import { afterEach, describe, expect, it, vi } from 'vitest';
import { cinemaApi } from './cinemaApi';
import { CinemaReadTimeoutError, CINEMA_READ_TIMEOUT_MS } from '../../overlay/src/cinema/cinemaReadTimeout';

describe('Cinema API: bounded read requests', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each([
    ['state', () => cinemaApi.getState()],
    ['media list', () => cinemaApi.listMedia('admin-secret')],
    ['top likes', () => cinemaApi.getTopLikes('admin-secret')],
  ])('times out the %s read after five seconds', async (_label, read) => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')), { once: true });
    })));

    const result = expect(read()).rejects.toBeInstanceOf(CinemaReadTimeoutError);
    await vi.advanceTimersByTimeAsync(CINEMA_READ_TIMEOUT_MS);
    await result;
  });

  it('times out a state body after headers arrive and lets the next read recover', async () => {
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

    const request = cinemaApi.getState();
    const result = expect(request).rejects.toBeInstanceOf(CinemaReadTimeoutError);
    await vi.advanceTimersByTimeAsync(CINEMA_READ_TIMEOUT_MS);
    await result;
    expect(signal?.aborted).toBe(true);

    await expect(cinemaApi.getState()).resolves.toEqual({ ok: true });
    expect(calls).toBe(2);
  });

  it('does not add the read timeout to write commands', async () => {
    vi.useFakeTimers();
    let resolveFetch!: (response: Response) => void;
    let requestSignal: AbortSignal | null | undefined;
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      requestSignal = init?.signal;
      return new Promise<Response>((resolve) => { resolveFetch = resolve; });
    }));

    let settled = false;
    const write = cinemaApi.setLoop('admin-secret', true, 41).then((value) => { settled = true; return value; });
    await Promise.resolve();
    await vi.advanceTimersByTimeAsync(CINEMA_READ_TIMEOUT_MS);
    expect(requestSignal).toBeUndefined();
    expect(settled).toBe(false);
    resolveFetch(new Response(JSON.stringify({ ok: true, commandId: 'loop', duplicate: false, appMode: 'CINEMA', modeEpoch: 1, revision: 42 }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    await expect(write).resolves.toMatchObject({ revision: 42 });
  });
});

describe('Cinema API: top likes', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends the admin token with the top-likes request', async () => {
    const result = { leaders: [], approximate: false, refreshedEveryMs: 5_000 };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(result), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.getTopLikes('admin-secret')).resolves.toEqual(result);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/cinema/likes/top');
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer admin-secret');
  });

  it('returns an empty result without requesting when the admin token is missing', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.getTopLikes()).resolves.toEqual({ leaders: [], approximate: true, refreshedEveryMs: 5_000 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('PATCHes the audience variant with the supplied expected revision', async () => {
    const ack = { ok: true, commandId: 'crowd-1', duplicate: false, appMode: 'CINEMA', modeEpoch: 3, revision: 42 };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(ack), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.setCrowdVariant('admin-secret', 'C', 41)).resolves.toEqual(ack);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/cinema/crowd');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('PATCH');
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
      commandId: expect.any(String), expectedRevision: 41, variant: 'C',
    });
  });
});

describe('Cinema API: hype party', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('POSTs one party command with an id, expected revision, and admin token', async () => {
    const ack = { ok: true, commandId: 'party-1', duplicate: false, appMode: 'CINEMA', modeEpoch: 3, revision: 42 };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(ack), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.startHypeParty('admin-secret', 41)).resolves.toEqual(ack);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/cinema/hype/party');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
      commandId: expect.any(String), expectedRevision: 41,
    });
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer admin-secret');
  });

  it('preserves a 409 message returned by the party endpoint', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({
      code: 'HYPE_PARTY_ACTIVE', message: 'Đang quẩy · 4s',
    }), { status: 409, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.startHypeParty('admin-secret', 41)).rejects.toMatchObject({
      status: 409, message: 'Đang quẩy · 4s',
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Cinema API: TikTok LIVE source', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('connects the requested TikTok account through the Cinema live endpoint', async () => {
    const result = { ok: true, source: 'TIKTOK', status: 'CONNECTED' };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(result), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.connectLive('admin-secret', '@next_account')).resolves.toEqual(result);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/live/connect');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
      name: 'Cinema LIVE', config: { mode: 'TIKTOK', tiktokUsername: '@next_account' },
    });
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer admin-secret');
  });

  it('disconnects through the Cinema live endpoint with the admin token', async () => {
    const result = { ok: true, status: 'DISCONNECTED' };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(result), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.disconnectLive('admin-secret')).resolves.toEqual(result);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/live/disconnect');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
    expect(fetchMock.mock.calls[0]?.[1]?.body).toBe('{}');
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer admin-secret');
  });
});

describe('Cinema API: media library', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('deletes the encoded media id with the admin token', async () => {
    const result = { ok: true, mediaId: 'media/a' };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(result), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.deleteMedia('admin-secret', 'media/a')).resolves.toEqual(result);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/cinema/media/media%2Fa');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('DELETE');
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer admin-secret');
  });

  it('POSTs the background media id with the expected revision and admin token', async () => {
    const ack = { ok: true, commandId: 'background-1', duplicate: false, appMode: 'CINEMA', modeEpoch: 3, revision: 42 };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(ack), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.setBackground('admin-secret', 'media/a', 41)).resolves.toEqual(ack);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/cinema/background');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
      commandId: expect.any(String), expectedRevision: 41, mediaId: 'media/a',
    });
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer admin-secret');
  });

  it('PATCHes the video loop preference with the expected revision and admin token', async () => {
    const ack = { ok: true, commandId: 'loop-1', duplicate: false, appMode: 'CINEMA', modeEpoch: 3, revision: 42 };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(ack), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.setLoop('admin-secret', true, 41)).resolves.toEqual(ack);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/cinema/loop');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('PATCH');
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toMatchObject({
      commandId: expect.any(String), expectedRevision: 41, loop: true,
    });
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer admin-secret');
  });

  it('registers a remote URL through the contract endpoint without changing the legacy link route', async () => {
    const result = { ok: true, media: { id: 'remote-1', kind: 'YOUTUBE', remoteId: 'abc123' } };
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(result), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await expect(cinemaApi.addRemoteMedia('admin-secret', 'https://youtu.be/abc123')).resolves.toEqual(result);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/cinema/media/remote');
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({ url: 'https://youtu.be/abc123' });
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get('Authorization')).toBe('Bearer admin-secret');
  });

  it('returns the server-specific message for a Drive folder in the P3 mock', async () => {
    vi.resetModules();
    vi.stubGlobal('location', { search: '?mock=1&p3=5' });
    const { cinemaApi: p3CinemaApi } = await import('./cinemaApi');

    expect(() => p3CinemaApi.addRemoteMedia('', 'https://drive.google.com/drive/folders/folder_id-012345'))
      .toThrowError(expect.objectContaining({
        message: 'Chỉ hỗ trợ liên kết tệp Google Drive; thư mục không được hỗ trợ.',
        status: 422,
        code: 'CINEMA_REMOTE_SOURCE_UNSUPPORTED',
      }));
  });

  it('reports remote readiness and player errors without an admin token', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ok: true }), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    }));
    vi.stubGlobal('fetch', fetchMock);

    await cinemaApi.reportRemoteMediaReady('remote/a', 12_000);
    await cinemaApi.reportRemoteMediaError('remote/a');

    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      '/api/cinema/media/remote%2Fa/ready', '/api/cinema/media/remote%2Fa/player-error',
    ]);
    expect(JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))).toEqual({ durationMs: 12_000 });
    expect(fetchMock.mock.calls[1]?.[1]?.body).toBe('{}');
    for (const [, init] of fetchMock.mock.calls) expect(new Headers(init?.headers).get('Authorization')).toBeNull();
  });
});
