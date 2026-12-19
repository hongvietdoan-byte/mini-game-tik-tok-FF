import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type APIRequestContext } from '@playwright/test';
import { getE2eTempDirectory } from './assets';

const serverUrl = `http://127.0.0.1:${Number(process.env.PLAYWRIGHT_SERVER_PORT ?? 18787)}`;
const runId = process.env.QUIZ_E2E_RUN_ID ?? String(process.pid);
const dataDirectory = join(getE2eTempDirectory(), `server-data-${runId}`);
const adminToken = readFileSync(join(dataDirectory, 'admin-token.txt'), 'utf8').trim();
const auth = { authorization: `Bearer ${adminToken}` };
const videoPath = join(getE2eTempDirectory(), 'c-0820-background-usage.mp4');

type CinemaState = {
  appMode: 'QUIZ' | 'CINEMA';
  modeEpoch: number;
  revision: number;
  cinema: { media: { mediaId: string | null; state: string }; background: { mediaId: string | null } };
};

async function readState(request: APIRequestContext) {
  const response = await request.get(`${serverUrl}/api/cinema/state`);
  expect(response.ok(), await response.text()).toBe(true);
  return await response.json() as CinemaState;
}

async function upload(request: APIRequestContext, name: string, usage: 'PLAYBACK' | 'BACKGROUND', video: Buffer) {
  const response = await request.post(`${serverUrl}/api/cinema/media/import`, {
    headers: {
      ...auth,
      'content-type': 'application/x-cinema-video',
      'x-file-name': name,
      'x-media-usage': usage,
    },
    data: video,
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json() as { media: { id: string; usage: string } }).media;
}

async function command(request: APIRequestContext, state: CinemaState, type: 'SELECT' | 'NEXT', mediaId?: string) {
  const response = await request.post(`${serverUrl}/api/cinema/commands`, {
    headers: auth,
    data: {
      type,
      ...(type === 'SELECT' ? { mediaId } : {}),
      commandId: `c-0820-${type.toLowerCase()}-${Date.now()}-${Math.random()}`,
      expectedRevision: state.revision,
    },
  });
  return response;
}

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x180:rate=24:duration=2',
    '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', videoPath,
  ], { stdio: 'pipe' });
});

test.afterAll(() => rmSync(videoPath, { force: true }));

test('C-0820 API rejects background SELECT, overlay plays its background and NEXT skips it', async ({ request, page }) => {
  test.skip(process.env.QUIZ_CINEMA_ENABLED !== '1', 'C-0820 API cần QUIZ_CINEMA_ENABLED=1.');
  const video = readFileSync(videoPath);
  const background = await upload(request, 'c-0820-background.mp4', 'BACKGROUND', video);
  await new Promise((resolve) => setTimeout(resolve, 20));
  const playbackOne = await upload(request, 'c-0820-playback-one.mp4', 'PLAYBACK', video);
  await new Promise((resolve) => setTimeout(resolve, 20));
  const playbackTwo = await upload(request, 'c-0820-playback-two.mp4', 'PLAYBACK', video);
  expect(background.usage).toBe('BACKGROUND');
  expect(playbackOne.usage).toBe('PLAYBACK');
  expect(playbackTwo.usage).toBe('PLAYBACK');

  const listing = await request.get(`${serverUrl}/api/cinema/media`, { headers: auth });
  expect(listing.ok(), await listing.text()).toBe(true);
  const listed = (await listing.json() as { media: Array<{ id: string; usage: string }> }).media;
  expect(listed.filter((item) => [background.id, playbackOne.id, playbackTwo.id].includes(item.id)).map((item) => item.usage))
    .toEqual(['BACKGROUND', 'PLAYBACK', 'PLAYBACK']);

  let state = await readState(request);
  if (state.appMode !== 'CINEMA') {
    const changed = await request.patch(`${serverUrl}/api/cinema/mode`, {
      headers: auth,
      data: { commandId: `c-0820-mode-${Date.now()}`, expectedRevision: state.modeEpoch, appMode: 'CINEMA' },
    });
    expect(changed.status(), await changed.text()).toBe(200);
    state = await readState(request);
  }

  const backgroundSet = await request.post(`${serverUrl}/api/cinema/background`, {
    headers: auth,
    data: { commandId: `c-0820-background-${Date.now()}`, expectedRevision: state.revision, mediaId: background.id },
  });
  expect(backgroundSet.status(), await backgroundSet.text()).toBe(200);
  state = await readState(request);
  expect(state.cinema.background.mediaId).toBe(background.id);
  await page.goto('/?mock=lobby&cinema=1&phase=IDLE');
  await expect(page.getByTestId('cinema-background-video')).toHaveAttribute('src', `/cinema/media/${encodeURIComponent(background.id)}`);

  const rejected = await command(request, state, 'SELECT', background.id);
  expect(rejected.status()).toBe(409);
  expect(await rejected.json()).toMatchObject({
    ok: false,
    code: 'CINEMA_MEDIA_BACKGROUND_ONLY',
    message: 'Video này thuộc mục video nền',
  });

  state = await readState(request);
  const selected = await command(request, state, 'SELECT', playbackOne.id);
  expect(selected.status(), await selected.text()).toBe(200);
  state = await readState(request);
  const next = await command(request, state, 'NEXT');
  expect(next.status(), await next.text()).toBe(200);
  expect((await readState(request)).cinema.media.mediaId).toBe(playbackTwo.id);
});
