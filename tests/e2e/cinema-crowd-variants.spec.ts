import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CINEMA_CROWD_VARIANTS, CINEMA_COMMENT_REGION, CINEMA_SLOT_PRIORITY } from '@quiz/cinema-core';
import { getE2eTempDirectory } from './assets';

const evidenceDirectory = 'E:\\Temp\\C-0459-cinema';
const mediaPath = resolve(getE2eTempDirectory(), 'cinema-crowd-variant-e2e.mp4');
const variantConfig = CINEMA_CROWD_VARIANTS;
let activeVariant: keyof typeof variantConfig = 'A';
let activeMode: 'PLAYING' | 'RESULT' = 'PLAYING';
let media: Buffer;
const namePool = ['Nguyễn Thị Minh Anh', 'Lê Ánh', 'ThanhNguyenVeryLongName20', 'Hà My', 'Phạm Gia Bảo'];

function stateFor() {
  const now = Date.now();
  const count = variantConfig[activeVariant].people;
  return {
    appMode: 'CINEMA', modeEpoch: 1, revision: 1, modeSwitchDisabledReason: null, serverTimeMs: now,
    cinema: {
      revision: 1,
      media: {
        state: activeMode === 'PLAYING' ? 'PLAYING' : 'ENDED', mediaId: activeMode === 'PLAYING' ? 'cinema-crowd-test' : null,
        kind: activeMode === 'PLAYING' ? 'LOCAL' : null, positionMs: 0, durationMs: 20_000,
        paused: activeMode !== 'PLAYING', startsAtServerMs: activeMode === 'PLAYING' ? now - 300 : null, error: null,
      },
      poll: { state: 'IDLE' },
      audience: { variant: activeVariant, slots: Array.from({ length: count }, (_, index) => ({
        slotId: `crowd-${activeVariant}-${index + 1}`, playerId: `opaque-${index + 1}`,
        spriteId: `placeholder-${String(index + 1).padStart(2, '0')}`,
        name: namePool[index % namePool.length]!, likeCount: Math.max(0, 20_000 - index * 117), rank: index + 1,
      })) },
      mc: { visible: false, text: null }, lighting: activeMode,
    },
  };
}

async function intercept(page: Page) {
  await page.route('**/api/cinema/state*', (route) => route.fulfill({ json: stateFor() }));
  await page.route('**/api/theme', (route) => route.fulfill({ json: {
    id: 'default', name: 'Giao diện mặc định', version: 1, tokens: {}, fonts: [], assets: {}, texts: {},
    cinemaTokens: {}, cinemaAssets: {}, cinemaSprites: [],
  } }));
  await page.route('**/assets/cinema-ffa/**', (route) => route.abort());
  await page.route('**/cinema/media/cinema-crowd-test', async (route) => {
    const range = route.request().headers().range;
    if (!range) return route.fulfill({ status: 200, contentType: 'video/mp4', headers: { 'Accept-Ranges': 'bytes' }, body: media });
    const match = /^bytes=(\d*)-(\d*)$/u.exec(range);
    if (!match) return route.fulfill({ status: 416, headers: { 'Content-Range': `bytes */${media.length}` } });
    const start = match[1] ? Number(match[1]) : Math.max(0, media.length - Number(match[2]));
    const end = match[2] && match[1] ? Math.min(media.length - 1, Number(match[2])) : media.length - 1;
    return route.fulfill({ status: 206, contentType: 'video/mp4', headers: {
      'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${media.length}`,
    }, body: media.subarray(start, end + 1) });
  });
}

async function openVariant(page: Page, variant: keyof typeof variantConfig, mode: 'PLAYING' | 'RESULT', suffix = '') {
  activeVariant = variant;
  activeMode = mode;
  await page.goto(`/?crowd=${variant}${suffix}`);
  await expect(page.getByTestId('cinema-stage')).toHaveAttribute('data-lighting', mode);
  await expect(page.getByTestId('cinema-audience-slot')).toHaveCount(variantConfig[variant].people);
  await expect(page.getByTestId('cinema-nameplate')).toHaveCount(variantConfig[variant].people);
  if (mode === 'PLAYING') {
    await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    await page.getByTestId('cinema-screen-video').evaluate(async (video: HTMLVideoElement) => {
      if (video.readyState < 2) await new Promise<void>((resolve) => video.addEventListener('loadeddata', () => resolve(), { once: true }));
      await new Promise<void>((resolve) => video.requestVideoFrameCallback(() => resolve()));
    });
  }
}

test.beforeAll(() => {
  mkdirSync(getE2eTempDirectory(), { recursive: true });
  mkdirSync(evidenceDirectory, { recursive: true });
  execFileSync('ffmpeg', [
    '-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'color=c=0x17212b:size=1920x1080:rate=24:duration=20',
    '-vf', 'drawbox=x=iw/3:y=ih/3:w=iw/3:h=ih/3:color=0x9b6124:t=fill',
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', mediaPath,
  ], { stdio: 'pipe' });
  media = readFileSync(mediaPath);
});

test.afterAll(() => rmSync(mediaPath, { force: true }));

test('A/B/C Cinema crowd rows, nameplates, comment-safe rank map and evidence', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1080, height: 1920 });
  await intercept(page);
  const playingImages = new Map<string, Buffer>();
  const rankImages = new Map<string, Buffer>();
  const zoomImages = new Map<string, { rowTwo: Buffer; lastRow: Buffer }>();

  for (const variant of ['A', 'B', 'C'] as const) {
    const rows = variantConfig[variant].rows;
    await openVariant(page, variant, 'PLAYING');
    await expect(page.getByTestId('cinema-screen-video')).toBeVisible();
    const playing = await page.screenshot({ path: join(evidenceDirectory, `${variant}-playing.png`), fullPage: true, animations: 'disabled' });
    playingImages.set(variant, playing);

    await openVariant(page, variant, 'RESULT');
    await expect(page.getByTestId('cinema-screen-result')).toBeVisible();
    await page.screenshot({ path: join(evidenceDirectory, `${variant}-result.png`), fullPage: true, animations: 'disabled' });

    await openVariant(page, variant, 'PLAYING', '&hud=tall');
    await expect(page.getByTestId('tiktok-hud')).toBeVisible();
    await page.screenshot({ path: join(evidenceDirectory, `${variant}-hud-tall.png`), fullPage: true, animations: 'disabled' });

    await openVariant(page, variant, 'PLAYING', '&rank=1');
    await expect(page.getByTestId('cinema-rank-debug')).toBeVisible();
    await expect(page.getByTestId('cinema-rank-debug').locator('b')).toHaveCount(variantConfig[variant].people);
    const expectedSeats = CINEMA_SLOT_PRIORITY[variant];
    for (let rank = 1; rank <= 3; rank += 1) {
      const seatIndex = expectedSeats[rank - 1]!;
      const target = page.locator(`[data-testid="cinema-nameplate"][data-rank="${rank}"]`);
      const box = await target.boundingBox();
      expect(box).not.toBeNull();
      const right = box!.x + box!.width;
      const bottom = box!.y + box!.height + 6;
      const overlapsComments = box!.x < CINEMA_COMMENT_REGION.right && right > CINEMA_COMMENT_REGION.left
        && box!.y < CINEMA_COMMENT_REGION.bottom && bottom > CINEMA_COMMENT_REGION.top;
      expect(overlapsComments, `${variant} rank ${rank}, seat ${seatIndex}`).toBe(false);
    }
    rankImages.set(variant, await page.screenshot({ path: join(evidenceDirectory, `${variant}-rank-overlay.png`), fullPage: true, animations: 'disabled' }));

    await page.setViewportSize({ width: 2160, height: 3840 });
    await openVariant(page, variant, 'PLAYING', '&rank=1');
    const cropRow = async (row: number) => {
      const boxes = await page.locator(`.cinema-figure-row-${row}`).evaluateAll((nodes) => nodes.map((node) => {
        const box = node.getBoundingClientRect();
        return { left: box.x, top: box.y, right: box.right, bottom: box.bottom };
      }));
      const plates = await page.locator(`.cinema-nameplate[data-row="${row}"]`).evaluateAll((nodes) => nodes.map((node) => {
        const box = node.getBoundingClientRect();
        return { left: box.x, top: box.y, right: box.right, bottom: box.bottom };
      }));
      const all = [...boxes, ...plates];
      const left = Math.max(0, Math.floor(Math.min(...all.map((box) => box.left)) - 28));
      const top = Math.max(0, Math.floor(Math.min(...all.map((box) => box.top)) - 60));
      const right = Math.min(2160, Math.ceil(Math.max(...all.map((box) => box.right)) + 28));
      const bottom = Math.min(3840, Math.ceil(Math.max(...all.map((box) => box.bottom)) + 28));
      return page.screenshot({ clip: { x: left, y: top, width: right - left, height: bottom - top }, animations: 'disabled' });
    };
    zoomImages.set(variant, { rowTwo: await cropRow(1), lastRow: await cropRow(rows.length - 1) });
    await page.setViewportSize({ width: 1080, height: 1920 });
  }

  const conceptPath = 'E:\\Temp\\C-0455-cinema\\asset-playing.png';
  const concept = existsSync(conceptPath) ? readFileSync(conceptPath) : Buffer.from('');
  const compare = await page.context().newPage();
  await compare.setViewportSize({ width: 1920, height: 1080 });
  const conceptSource = concept.length ? `data:image/png;base64,${concept.toString('base64')}` : '';
  const cards = [
    ['Concept', conceptSource], ...(['A', 'B', 'C'] as const).map((variant) => [variant, `data:image/png;base64,${playingImages.get(variant)!.toString('base64')}`]),
  ];
  await compare.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 24px Arial}.grid{height:100vh;display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:12px;box-sizing:border-box}.card{display:grid;grid-template-rows:42px 1fr;min-width:0;border:1px solid #ba9852;background:#211a12}.card b{text-align:center;padding:8px}.card img{width:100%;height:100%;object-fit:contain;background:#080706}</style><div class="grid">${cards.map(([label, source]) => `<div class="card"><b>${label}</b>${source ? `<img src="${source}"/>` : '<div>Concept ảnh cũ chưa có</div>'}</div>`).join('')}</div>`);
  await compare.screenshot({ path: join(evidenceDirectory, 'compare-ABC-concept.png'), fullPage: true, animations: 'disabled' });

  const rankPage = await page.context().newPage();
  await rankPage.setViewportSize({ width: 1920, height: 1080 });
  await rankPage.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 22px Arial}.grid{height:100vh;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;padding:12px;box-sizing:border-box}.card{display:grid;grid-template-rows:42px 1fr;min-width:0;border:1px solid #ba9852}.card b{text-align:center;padding:8px}.card img{width:100%;height:100%;object-fit:contain;background:#080706}</style><div class="grid">${(['A', 'B', 'C'] as const).map((variant) => `<div class="card"><b>${variant} · hạng chỗ ngồi + vùng bình luận</b><img src="data:image/png;base64,${rankImages.get(variant)!.toString('base64')}"/></div>`).join('')}</div>`);
  await rankPage.screenshot({ path: join(evidenceDirectory, 'rank-overlay-ABC.png'), fullPage: true, animations: 'disabled' });

  const zoomPage = await page.context().newPage();
  await zoomPage.setViewportSize({ width: 6480, height: 900 });
  const zoomCards = (['A', 'B', 'C'] as const).map((variant) => {
    const images = zoomImages.get(variant)!;
    return `<div class="card"><h2>${variant}</h2><b>Hàng 2 · phóng 2×</b><img src="data:image/png;base64,${images.rowTwo.toString('base64')}"/><b>Hàng cuối · phóng 2×</b><img src="data:image/png;base64,${images.lastRow.toString('base64')}"/></div>`;
  });
  await zoomPage.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 28px Arial}.grid{display:grid;grid-template-columns:repeat(3,2160px);gap:12px;padding:12px}.card{display:flex;flex-direction:column;min-width:0;border:1px solid #ba9852}.card h2,.card b{text-align:center;margin:0;padding:6px}.card img{display:block;width:100%;height:auto;max-height:none;object-fit:contain;background:#080706}</style><div class="grid">${zoomCards.join('')}</div>`);
  await zoomPage.screenshot({ path: join(evidenceDirectory, 'zoom-nameplate-ABC.png'), fullPage: true, animations: 'disabled' });
  await zoomPage.setContent(`<style>html,body{margin:0;background:#14110d;color:#fff;font:700 28px Arial}.grid{display:grid;grid-template-columns:repeat(3,2160px);gap:12px;padding:12px}.card{display:flex;flex-direction:column;min-width:0;border:1px solid #ba9852}.card h2{text-align:center;margin:0;padding:6px}.card img{display:block;width:100%;height:auto;max-height:none;object-fit:contain;background:#080706}</style><div class="grid">${(['A', 'B', 'C'] as const).map((variant) => `<div class="card"><h2>${variant} · hàng cuối · phóng 2×</h2><img src="data:image/png;base64,${zoomImages.get(variant)!.lastRow.toString('base64')}"/></div>`).join('')}</div>`);
  await zoomPage.screenshot({ path: join(evidenceDirectory, 'zoom-hang-cuoi-ABC.png'), fullPage: true, animations: 'disabled' });
});
