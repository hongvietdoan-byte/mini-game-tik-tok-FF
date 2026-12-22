import { afterEach, describe, expect, it, vi } from 'vitest';
import { cinemaAutomaticProbeCandidates, createCinemaVideoProbeSession, probeCinemaVideo } from './cinemaVideoProbe';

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
  it('memoizes only playable results per media id for the page session', async () => {
    const probe = vi.fn(async () => 'playable' as const);
    const session = createCinemaVideoProbeSession(probe);
    const first = session.check('media-1', '/same-preview-url', { priority: 'manual' });
    const second = session.check('media-1', '/same-preview-url', { priority: 'manual' });

    expect(first).toBe(second);
    await expect(first).resolves.toBe('playable');
    await session.check('media-1', '/different-url', { priority: 'manual' });
    expect(probe).toHaveBeenCalledOnce();
    expect(session.has('media-1')).toBe(true);
  });

  it('retries a negative result on a later manual click and caches the successful retry', async () => {
    const probe = vi.fn()
      .mockResolvedValueOnce('unplayable' as const)
      .mockResolvedValueOnce('playable' as const);
    const session = createCinemaVideoProbeSession(probe);

    await expect(session.check('media-1', '/media-1', { priority: 'manual', force: true })).resolves.toBe('unplayable');
    expect(session.has('media-1')).toBe(false);
    await expect(session.check('media-1', '/media-1', { priority: 'manual', force: true })).resolves.toBe('playable');
    expect(session.has('media-1')).toBe(true);
    await expect(session.check('media-1', '/media-1', { priority: 'manual' })).resolves.toBe('playable');
    expect(probe).toHaveBeenCalledTimes(2);
  });

  it('runs only one probe at a time and promotes a manual click ahead of queued automatic probes', async () => {
    const resolvers = new Map<string, (result: 'playable' | 'unplayable' | 'unknown') => void>();
    const started: string[] = [];
    let activeCount = 0;
    let maximumActiveCount = 0;
    const probe = vi.fn((source: string) => new Promise<'playable' | 'unplayable' | 'unknown'>((resolve) => {
      started.push(source);
      activeCount += 1;
      maximumActiveCount = Math.max(maximumActiveCount, activeCount);
      resolvers.set(source, (result) => { activeCount -= 1; resolve(result); });
    }));
    const session = createCinemaVideoProbeSession(probe);
    const firstAutomatic = session.check('first', '/first', { priority: 'automatic' });
    const secondAutomatic = session.check('second', '/second', { priority: 'automatic' });
    const manual = session.check('manual', '/manual', { priority: 'manual', force: true });
    await Promise.resolve();
    expect(started).toEqual(['/first']);
    resolvers.get('/first')!('playable');
    await firstAutomatic;
    await Promise.resolve();
    expect(started).toEqual(['/first', '/manual']);
    resolvers.get('/manual')!('playable');
    await manual;
    await Promise.resolve();
    expect(started).toEqual(['/first', '/manual', '/second']);
    resolvers.get('/second')!('playable');
    await secondAutomatic;
    expect(maximumActiveCount).toBe(1);
  });
});

describe('cinemaAutomaticProbeCandidates', () => {
  const media = Array.from({ length: 10 }, (_, index) => ({ id: `local-${index}`, kind: 'LOCAL' }));

  it('limits the initial automatic set to the selected video and applied background', () => {
    expect(cinemaAutomaticProbeCandidates(media, 'local-2', 'local-7').map((item) => item.id)).toEqual(['local-2', 'local-7']);
  });

  it('does not schedule automatic probes while live playback is active', () => {
    expect(cinemaAutomaticProbeCandidates(media, 'local-2', 'local-7', ['local-new'], true)).toEqual([]);
  });

  it('adds newly discovered local ids once and deduplicates selected/background ids', () => {
    const candidates = cinemaAutomaticProbeCandidates(media, 'local-2', 'local-7', ['local-2', 'local-9', 'remote-id']);
    expect(candidates.map((item) => item.id)).toEqual(['local-2', 'local-7', 'local-9']);
  });
});
