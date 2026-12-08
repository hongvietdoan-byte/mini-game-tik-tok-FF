import { afterEach, describe, expect, it, vi } from 'vitest';
import { cinemaApi } from './cinemaApi';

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
});
