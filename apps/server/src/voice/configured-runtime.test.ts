import { createHash } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configuredMcVoiceRuntime } from './configured-runtime';
import { mcVoiceSettingsForEvent } from './types';

const tempDirectories: string[] = [];

async function profileFile(value: unknown) {
  const directory = await mkdtemp(join(tmpdir(), 'mc-voice-profile-'));
  tempDirectories.push(directory);
  const path = join(directory, 'profile.json');
  await writeFile(path, JSON.stringify(value), { encoding: 'utf8', mode: 0o600 });
  return path;
}

afterEach(async () => {
  vi.unstubAllEnvs();
  await Promise.all(tempDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

beforeEach(() => {
  vi.stubEnv('DEEPIX_TOKEN', '');
});

describe('configuredMcVoiceRuntime với profile tạm', () => {
  it('tắt runtime khi profile thiếu hoặc sai, không ném chi tiết filesystem', async () => {
    vi.stubEnv('CLIPAI_TOKEN', 'fake-token');
    await expect(configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: join(tmpdir(), 'missing-profile.json') }))
      .resolves.toBeNull();
    const invalid = await profileFile({ baseUrl: 'http://api.example.test/', provider: 'fake', model: 'm', voiceId: 'v', voiceSettings: {}, allowedCdnHosts: ['cdn.example.test'] });
    await expect(configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: invalid })).resolves.toBeNull();
  });

  it('đọc profile cục bộ và chỉ lấy token từ env', async () => {
    vi.stubEnv('CLIPAI_TOKEN', 'fake-token');
    const path = await profileFile({
      baseUrl: 'https://api.example.test/', provider: 'fake-provider', model: 'fake-model', voiceId: 'fake-voice',
      voiceSettings: { volume: 1 }, allowedCdnHosts: ['cdn.example.test'],
    });
    const runtime = await configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: path });
    expect(runtime).not.toBeNull();
    expect(runtime!.profile).toMatchObject({ model: 'fake-model', voiceKey: expect.stringMatching(/^[a-f0-9]{64}$/), rate: 1, voiceSettings: { volume: 1 } });
    expect(Boolean(await runtime!.credentials.get())).toBe(true);

    const changedProfile = await profileFile({
      baseUrl: 'https://api.example.test/', provider: 'fake-provider', model: 'fake-model', voiceId: 'other-fake-voice',
      voiceSettings: { volume: 1 }, allowedCdnHosts: ['cdn.example.test'],
    });
    const changed = await configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: changedProfile });
    expect(changed!.profile.voiceKey).not.toBe(runtime!.profile.voiceKey);

    vi.stubEnv('CLIPAI_TOKEN', '');
    await expect(configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: path })).resolves.toBeNull();
  });

  it('profile ClipAI cũ và Weave cùng gọi máy chủ Weave, giữ nguyên khoá audio đã tạo', async () => {
    vi.stubEnv('CLIPAI_TOKEN', 'fake-token');
    const fetchMock = vi.fn(async () => Response.json({ code: 0, status: 'success', data: { items: [] } }));
    vi.stubGlobal('fetch', fetchMock);
    try {
      const keys: string[] = [];
      for (const baseUrl of ['https://clipai.ingarena.net/', 'https://weave.ingarena.net/']) {
        const path = await profileFile({
          baseUrl, provider: 'fake-provider', model: 'fake-model', voiceId: 'fake-voice',
          voiceSettings: {}, allowedCdnHosts: ['cdn.example.test'],
        });
        const runtime = await configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: path });
        keys.push(runtime!.profile.voiceKey);
        await runtime!.service.checkAuthentication!();
      }
      expect(keys).toEqual(Array(2).fill(createHash('sha256')
        .update(JSON.stringify(['https://clipai.ingarena.net', 'fake-provider', 'fake-model', 'fake-voice'])).digest('hex')));
      const urls = (fetchMock.mock.calls as unknown as [URL][]).map(([url]) => String(url));
      expect(urls).toHaveLength(2);
      for (const url of urls) expect(url).toContain('https://weave.ingarena.net/api/weave/clipai/sound/audio-list?');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('nạp riêng từ điển cục bộ và chỉ áp dụng cho text sinh giọng', async () => {
    vi.stubEnv('CLIPAI_TOKEN', 'fake-token');
    const path = await profileFile({
      baseUrl: 'https://api.example.test/', provider: 'fake-provider', model: 'fake-model', voiceId: 'fake-voice',
      voiceSettings: { volume: 1 }, allowedCdnHosts: ['cdn.example.test'],
    });
    const dictionary = join(dirname(path), 'mc-pronunciation.json');
    await writeFile(dictionary, JSON.stringify({ version: 1, entries: [{ from: 'MVP', to: 'em vi pi', caseInsensitive: true }] }));
    const runtime = await configuredMcVoiceRuntime({
      cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: path, pronunciationFile: dictionary,
    });
    expect(runtime?.service.prepareSynthesisText('MVP và MVPs')).toBe('em vi pi và MVPs');
  });

  it('chấp nhận ghi đè voiceSettings theo sự kiện, nhưng kiểm tra tên sự kiện và kiểu setting', async () => {
    vi.stubEnv('CLIPAI_TOKEN', 'fake-token');
    const path = await profileFile({
      baseUrl: 'https://api.example.test/', provider: 'fake-provider', model: 'fake-model', voiceId: 'fake-voice',
      voiceSettings: { volume: 1, style: 'neutral' },
      voiceSettingsByEvent: { COUNTDOWN: { style: 'excited', pitch: 1.1 }, ANSWER_REVEAL: { style: 'warm' } },
      allowedCdnHosts: ['cdn.example.test'],
    });
    const runtime = await configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: path });
    expect(runtime?.profile.voiceSettingsByEvent).toEqual({ COUNTDOWN: { style: 'excited', pitch: 1.1 }, ANSWER_REVEAL: { style: 'warm' } });
    expect(mcVoiceSettingsForEvent(runtime!.profile, 'COUNTDOWN')).toEqual({ volume: 1, style: 'excited', pitch: 1.1 });
    expect(mcVoiceSettingsForEvent(runtime!.profile, 'WELCOME')).toEqual({ volume: 1, style: 'neutral' });
    expect(await profileFile({
      baseUrl: 'https://api.example.test/', provider: 'fake-provider', model: 'fake-model', voiceId: 'fake-voice',
      voiceSettings: { volume: 1 }, voiceSettingsByEvent: { UNKNOWN: { style: 'excited' } },
      allowedCdnHosts: ['cdn.example.test'],
    }).then((invalid) => configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: invalid })))
      .toBeNull();
    expect(await profileFile({
      baseUrl: 'https://api.example.test/', provider: 'fake-provider', model: 'fake-model', voiceId: 'fake-voice',
      voiceSettings: { volume: 1 }, voiceSettingsByEvent: { WELCOME: { pitch: Number.NaN } },
      allowedCdnHosts: ['cdn.example.test'],
    }).then((invalid) => configuredMcVoiceRuntime({ cacheDirectory: join(tmpdir(), 'unused-cache'), profileFile: invalid })))
      .toBeNull();
  });
});
