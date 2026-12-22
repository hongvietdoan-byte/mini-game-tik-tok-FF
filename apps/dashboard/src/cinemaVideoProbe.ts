export const CINEMA_VIDEO_PLAYBACK_WARNING = 'Trình duyệt không phát được video này. Hãy xuất lại H.264.';
export const CINEMA_VIDEO_PROBE_UNKNOWN_MESSAGE = 'Chưa rõ khả năng phát video này. Bạn vẫn có thể tiếp tục.';

export type CinemaVideoProbeResult = 'playable' | 'unplayable' | 'unknown';

type ProbeVideo = Pick<HTMLVideoElement,
  'muted' | 'preload' | 'src' | 'videoWidth' | 'onloadeddata' | 'onerror' | 'load' | 'pause' | 'removeAttribute' | 'remove' | 'setAttribute' | 'tabIndex'> & {
    style: Pick<CSSStyleDeclaration, 'cssText'>;
  };

export function cinemaPreviewSource(media: { id: string; kind: string }): string {
  return media.kind === 'DRIVE'
    ? `/cinema/stream/${encodeURIComponent(media.id)}`
    : `/cinema/media/${encodeURIComponent(media.id)}`;
}

export function probeCinemaVideo(source: string, timeoutMs = 6_000): Promise<CinemaVideoProbeResult> {
  return new Promise((resolve) => {
    const video = document.createElement('video') as ProbeVideo;
    video.muted = true;
    video.preload = 'metadata';
    video.style.cssText = 'position:fixed;left:-10000px;top:0;width:1px;height:1px;opacity:0;pointer-events:none';
    video.setAttribute('aria-hidden', 'true');
    video.tabIndex = -1;
    document.body.appendChild(video as unknown as HTMLVideoElement);

    let settled = false;
    let timer: ReturnType<typeof setTimeout>;
    const finish = (result: CinemaVideoProbeResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      video.onloadeddata = null;
      video.onerror = null;
      try {
        video.pause();
        video.removeAttribute('src');
        video.load();
      } catch {
        // Cleanup must not turn a settled probe into a rejected promise.
      } finally {
        video.remove();
      }
      resolve(result);
    };

    video.onloadeddata = () => finish(video.videoWidth > 0 ? 'playable' : 'unplayable');
    video.onerror = () => finish('unplayable');
    timer = setTimeout(() => finish('unknown'), timeoutMs);
    try {
      video.src = source;
      video.load();
    } catch {
      finish('unplayable');
    }
  });
}

export function createCinemaVideoProbeSession(
  probe: (source: string) => Promise<CinemaVideoProbeResult> = probeCinemaVideo,
) {
  const checks = new Map<string, Promise<CinemaVideoProbeResult>>();
  return {
    check(mediaId: string, source: string): Promise<CinemaVideoProbeResult> {
      const current = checks.get(mediaId);
      if (current) return current;
      const result = Promise.resolve().then(() => probe(source));
      checks.set(mediaId, result);
      return result;
    },
    has(mediaId: string) {
      return checks.has(mediaId);
    },
  };
}
