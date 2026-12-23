export const CINEMA_READ_TIMEOUT_MS = 5_000;

export class CinemaReadTimeoutError extends Error {
  constructor(readonly timeoutMs: number) {
    super(`Đọc trạng thái Cinema quá ${timeoutMs / 1_000} giây.`);
    this.name = 'CinemaReadTimeoutError';
  }
}

export async function fetchWithTimeout<T>(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number,
  readBody: (response: Response) => Promise<T>,
): Promise<{ response: Response; body: T }> {
  const controller = new AbortController();
  const externalSignal = init.signal;
  let timedOut = false;
  const abortFromCaller = () => controller.abort(externalSignal?.reason);
  if (externalSignal?.aborted) abortFromCaller();
  else externalSignal?.addEventListener('abort', abortFromCaller, { once: true });

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    const body = await readBody(response);
    return { response, body };
  } catch (error) {
    if (timedOut) throw new CinemaReadTimeoutError(timeoutMs);
    throw error;
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', abortFromCaller);
  }
}
