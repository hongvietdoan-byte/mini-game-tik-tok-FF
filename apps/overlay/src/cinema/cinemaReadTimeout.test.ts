import { afterEach, describe, expect, it, vi } from 'vitest';
import { CinemaReadTimeoutError, CINEMA_READ_TIMEOUT_MS, fetchWithTimeout } from './cinemaReadTimeout';

describe('Cinema read timeout', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('aborts a read after five seconds and reports a timeout', async () => {
    vi.useFakeTimers();
    let signal: AbortSignal | undefined;
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      signal = init?.signal ?? undefined;
      signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    })));

    const request = fetchWithTimeout('/api/cinema/state', {}, CINEMA_READ_TIMEOUT_MS, (response) => response.json());
    const result = expect(request).rejects.toMatchObject({ name: 'CinemaReadTimeoutError', timeoutMs: CINEMA_READ_TIMEOUT_MS });
    await vi.advanceTimersByTimeAsync(CINEMA_READ_TIMEOUT_MS - 1);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await result;
    expect(signal?.aborted).toBe(true);
  });

  it('clears the timeout after a successful response', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 200 })));

    await expect(fetchWithTimeout('/api/cinema/state', {}, CINEMA_READ_TIMEOUT_MS, (response) => response.json()))
      .resolves.toMatchObject({ response: expect.any(Response), body: {} });
    await vi.advanceTimersByTimeAsync(CINEMA_READ_TIMEOUT_MS);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it('keeps the timeout active through a stalled response body and permits a later read', async () => {
    vi.useFakeTimers();
    let calls = 0;
    let signal: AbortSignal | null | undefined;
    vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      calls += 1;
      if (calls > 1) return new Response(JSON.stringify({ ok: true }), { status: 200 });
      signal = init?.signal;
      const response = new Response(null, { status: 200 });
      Object.defineProperty(response, 'json', { value: () => new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
      }) });
      return response;
    }));

    const request = fetchWithTimeout('/api/cinema/state', {}, CINEMA_READ_TIMEOUT_MS, (response) => response.json());
    const result = expect(request).rejects.toBeInstanceOf(CinemaReadTimeoutError);
    await vi.advanceTimersByTimeAsync(CINEMA_READ_TIMEOUT_MS);
    await result;
    expect(signal?.aborted).toBe(true);

    await expect(fetchWithTimeout('/api/cinema/state', {}, CINEMA_READ_TIMEOUT_MS, (response) => response.json()))
      .resolves.toMatchObject({ body: { ok: true } });
    expect(calls).toBe(2);
  });

  it('preserves a caller abort instead of labelling it as a timeout', async () => {
    vi.useFakeTimers();
    const abort = new AbortController();
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    })));
    const request = fetchWithTimeout('/api/cinema/state', { signal: abort.signal }, CINEMA_READ_TIMEOUT_MS, (response) => response.json());
    const result = expect(request).rejects.toMatchObject({ name: 'AbortError' });
    abort.abort();
    await result;
  });
});
