import { afterEach, describe, expect, it, vi } from 'vitest';
import { createCinemaVideoProbeSession, probeCinemaVideo } from './cinemaVideoProbe';

type FakeVideo = {
  muted: boolean;
  preload: string;
  src: string;
  videoWidth: number;
  onloadeddata: (() => void) | null;
  onerror: (() => void) | null;
  style: { cssText: string };
  tabIndex: number;
  setAttribute: ReturnType<typeof vi.fn>;
  removeAttribute: ReturnType<typeof vi.fn>;
  load: ReturnType<typeof vi.fn>;
  pause: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  fireLoadedData: () => void;
  fireError: () => void;
  setWidth: (width: number) => void;
};

function installVideoFactory() {
  const videos: FakeVideo[] = [];
  const body = { appendChild: vi.fn() };
  vi.stubGlobal('document', {
    createElement: vi.fn(() => {
      let video: FakeVideo;
      video = {
        muted: false,
        preload: '',
        src: '',
        videoWidth: 0,
        onloadeddata: null as (() => void) | null,
        onerror: null as (() => void) | null,
        style: { cssText: '' },
        tabIndex: 0,
        setAttribute: vi.fn(),
        removeAttribute: vi.fn(function (this: { src: string }) { this.src = ''; }),
        load: vi.fn(),
        pause: vi.fn(),
        remove: vi.fn(),
        fireLoadedData: () => { video.onloadeddata?.(); },
        fireError: () => { video.onerror?.(); },
        setWidth: (width: number) => { video.videoWidth = width; },
      } as unknown as FakeVideo;
      videos.push(video);
      return video;
    }),
    body,
  });
  return { videos, body };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('probeCinemaVideo', () => {
  it('accepts loadeddata with a non-zero video width and removes the source', async () => {
    const { videos, body } = installVideoFactory();
    const result = probeCinemaVideo('/cinema/media/good');
    const video = videos[0]!;

    expect(video.muted).toBe(true);
    expect(video.preload).toBe('metadata');
    expect(video.src).toBe('/cinema/media/good');
    expect(body.appendChild).toHaveBeenCalledWith(video);
    video.setWidth(1_920);
    video.fireLoadedData();

    await expect(result).resolves.toBe('playable');
    expect(video.removeAttribute).toHaveBeenCalledWith('src');
    expect(video.src).toBe('');
    expect(video.load).toHaveBeenCalledTimes(2);
    expect(video.remove).toHaveBeenCalledOnce();
  });

  it('marks a browser media error as unplayable and also cleans up', async () => {
    const { videos } = installVideoFactory();
    const result = probeCinemaVideo('/cinema/media/broken');
    const video = videos[0]!;
    video.fireError();

    await expect(result).resolves.toBe('unplayable');
    expect(video.src).toBe('');
    expect(video.remove).toHaveBeenCalledOnce();
  });

  it('treats loadeddata with zero width as unplayable', async () => {
    const { videos } = installVideoFactory();
    const result = probeCinemaVideo('/cinema/media/zero-width');
    videos[0]!.fireLoadedData();

    await expect(result).resolves.toBe('unplayable');
  });

  it('returns unknown after six seconds without blocking longer', async () => {
    vi.useFakeTimers();
    const { videos } = installVideoFactory();
    const result = probeCinemaVideo('/cinema/media/slow');

    await vi.advanceTimersByTimeAsync(6_001);
    await expect(result).resolves.toBe('unknown');
    expect(videos[0]!.src).toBe('');
    expect(videos[0]!.remove).toHaveBeenCalledOnce();
  });
});

describe('createCinemaVideoProbeSession', () => {
  it('memoizes the result per media id for the page session', async () => {
    const probe = vi.fn(async () => 'playable' as const);
    const session = createCinemaVideoProbeSession(probe);
    const first = session.check('media-1', '/same-preview-url');
    const second = session.check('media-1', '/same-preview-url');

    expect(first).toBe(second);
    await expect(first).resolves.toBe('playable');
    await session.check('media-1', '/different-url');
    expect(probe).toHaveBeenCalledOnce();
    expect(session.has('media-1')).toBe(true);
  });
});
