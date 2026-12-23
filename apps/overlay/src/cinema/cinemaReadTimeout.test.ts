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

    const request = fetchWithTimeout('/api/cinema/state');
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

    await expect(fetchWithTimeout('/api/cinema/state')).resolves.toBeInstanceOf(Response);
    await vi.advanceTimersByTimeAsync(CINEMA_READ_TIMEOUT_MS);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it('preserves a caller abort instead of labelling it as a timeout', async () => {
    vi.useFakeTimers();
    const abort = new AbortController();
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    })));
    const request = fetchWithTimeout('/api/cinema/state', { signal: abort.signal });
    const result = expect(request).rejects.toMatchObject({ name: 'AbortError' });
    abort.abort();
    await result;
  });
});
