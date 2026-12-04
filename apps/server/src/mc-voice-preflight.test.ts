import { rm } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ManualScheduler, MockAdapter } from '@quiz/live-adapters';
import { Store } from '@quiz/persistence';
import { DEMO_PACK, DEMO_QUESTIONS } from '../../../fixtures/questions';
import { testTempRootAsync } from '../../../tests/support/tempRoot';
import { buildApp, type QuizApp } from './app';
import { McVoiceCache } from './voice/cache';
import { McVoiceService } from './voice/service';
import type { McVoiceAudio, McVoiceAuthCheckResult, McVoiceCredentialStore, McVoiceProfile, McVoiceProvider } from './voice/types';

const TOKEN = 'mc-voice-preflight-test-token';
const AUTH = { authorization: `Bearer ${TOKEN}` };
const profile: McVoiceProfile = { model: 'test-model', voiceKey: 'test-voice', rate: 1, voiceSettings: {} };
type Harness = { root: string; store: Store; quiz: QuizApp; scheduler: ManualScheduler; probe: ReturnType<typeof vi.fn> };
const opened: Harness[] = [];

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

async function makeHarness(probeImpl: () => Promise<McVoiceAuthCheckResult>, configured = true): Promise<Harness> {
  const root = await testTempRootAsync('mc-voice-preflight-');
  const store = new Store(join(root, 'data', 'quiz.db'));
  const scheduler = new ManualScheduler(1_000);
  store.seedQuestions(DEMO_PACK, DEMO_QUESTIONS, scheduler.now());
  const probe = vi.fn(probeImpl);
  const provider: McVoiceProvider = {
    synthesize: vi.fn(async (): Promise<McVoiceAudio> => ({ bytes: new Uint8Array([1]), durationMs: 1_000, format: 'mp3' })),
    checkAuthentication: probe,
  };
  const credentials: McVoiceCredentialStore = {
    get: vi.fn(async () => 'test-provider-token'),
    set: vi.fn(async () => {}),
    clear: vi.fn(async () => {}),
  };
  const service = new McVoiceService(provider, new McVoiceCache(join(root, 'voice-cache')), credentials, {
    normalize: async (audio) => audio,
  });
  const quiz = await buildApp({
    store,
    scheduler,
    adminToken: TOKEN,
    repositoryRoot: process.cwd(),
    adapterFactory: () => new MockAdapter(),
    ...(configured ? { mcVoice: { service, profile } } : {}),
  });
  const harness = { root, store, quiz, scheduler, probe };
  opened.push(harness);
  const created = await quiz.app.inject({
    method: 'POST',
    url: '/api/sessions',
    headers: AUTH,
    payload: { name: 'MC voice preflight test', config: {
      mode: 'MOCK', packId: DEMO_PACK.id, allowDemoQuestions: true, questionsPerRound: 10, mcVoiceEnabled: true,
    } },
  });
  expect(created.statusCode).toBe(201);
  return harness;
}

async function mcVoiceCheck(harness: Harness) {
  const response = await harness.quiz.app.inject({ method: 'GET', url: '/api/preflight', headers: AUTH });
  const checks = response.json().checks as { id: string; status: 'PASS' | 'FAIL' | 'WARN'; reason: string }[];
  const check = checks.find((item) => item.id === 'mcVoice');
  if (!check) throw new Error('Thiếu check mcVoice trong preflight.');
  return check;
}

async function waitForProbe(harness: Harness) {
  const probePromise = harness.probe.mock.results[0]?.value as Promise<McVoiceAuthCheckResult> | undefined;
  await probePromise;
  await new Promise<void>((resolve) => setImmediate(resolve));
}

afterEach(async () => {
  for (const harness of opened.splice(0)) {
    await harness.quiz.close().catch(() => {});
    await harness.store.closeAsync();
    await rm(harness.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
  vi.restoreAllMocks();
});

describe('MC voice preflight auth probe', () => {
  it('hiện WARN khi chưa có probe, không chặn preflight và cập nhật đủ ba kết quả', async () => {
    const pending = deferred<McVoiceAuthCheckResult>();
    const harness = await makeHarness(() => pending.promise);
    const checking = await mcVoiceCheck(harness);
    expect(checking).toMatchObject({ status: 'WARN', reason: 'Đang kiểm tra giọng MC…' });
    const started = performance.now();
    const repeated = await mcVoiceCheck(harness);
    expect(performance.now() - started).toBeLessThan(200);
    expect(repeated).toMatchObject({ status: 'WARN', reason: 'Đang kiểm tra giọng MC…' });
    pending.resolve('OK');
    await waitForProbe(harness);
    expect(await mcVoiceCheck(harness)).toMatchObject({ status: 'PASS', reason: 'Giọng đọc MC đã sẵn sàng.' });

    const auth = await makeHarness(async () => 'AUTH');
    await waitForProbe(auth);
    expect(await mcVoiceCheck(auth)).toMatchObject({ status: 'WARN', reason: 'Dịch vụ giọng từ chối đăng nhập. Thay token rồi khởi động lại game.' });

    const unreachable = await makeHarness(async () => 'UNREACHABLE');
    await waitForProbe(unreachable);
    expect(await mcVoiceCheck(unreachable)).toMatchObject({ status: 'WARN', reason: 'Không kết nối được dịch vụ giọng.' });
  });

  it('giữ cảnh báo cũ khi chưa có cấu hình và chỉ gọi probe một lần trong cache 60 giây', async () => {
    const withoutConfig = await makeHarness(async () => 'OK', false);
    expect(await mcVoiceCheck(withoutConfig)).toMatchObject({
      status: 'WARN', reason: 'Chưa có profile hoặc thông tin xác thực; phiên vẫn chạy và bỏ qua giọng đọc MC.',
    });
    expect(withoutConfig.probe).not.toHaveBeenCalled();

    const probe = vi.fn(async () => 'AUTH' as const);
    const cached = await makeHarness(probe);
    await waitForProbe(cached);
    await Promise.all(Array.from({ length: 10 }, () => mcVoiceCheck(cached)));
    expect(probe).toHaveBeenCalledTimes(1);
    cached.scheduler.advance(60_001);
    await mcVoiceCheck(cached);
    const latest = cached.probe.mock.results[1]?.value as Promise<McVoiceAuthCheckResult> | undefined;
    await latest;
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('giữ kết quả gần nhất trong khi probe hết hạn chạy nền cập nhật', async () => {
    const refresh = deferred<McVoiceAuthCheckResult>();
    const probe = vi.fn()
      .mockResolvedValueOnce('OK' as const)
      .mockReturnValueOnce(refresh.promise);
    const harness = await makeHarness(probe);
    await waitForProbe(harness);
    expect(await mcVoiceCheck(harness)).toMatchObject({ status: 'PASS', reason: 'Giọng đọc MC đã sẵn sàng.' });

    harness.scheduler.advance(60_001);
    expect(await mcVoiceCheck(harness)).toMatchObject({ status: 'PASS', reason: 'Giọng đọc MC đã sẵn sàng.' });
    expect(probe).toHaveBeenCalledTimes(2);

    refresh.resolve('AUTH');
    const refreshPromise = probe.mock.results[1]?.value as Promise<McVoiceAuthCheckResult> | undefined;
    await refreshPromise;
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(await mcVoiceCheck(harness)).toMatchObject({
      status: 'WARN', reason: 'Dịch vụ giọng từ chối đăng nhập. Thay token rồi khởi động lại game.',
    });
  });
});
