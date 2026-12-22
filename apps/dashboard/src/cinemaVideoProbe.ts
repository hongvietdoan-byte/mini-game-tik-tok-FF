export const CINEMA_VIDEO_PLAYBACK_WARNING = 'Trình duyệt không phát được video này. Hãy xuất lại H.264.';
export const CINEMA_VIDEO_PROBE_UNKNOWN_MESSAGE = 'Chưa rõ khả năng phát video này. Bạn vẫn có thể tiếp tục.';

export type CinemaVideoProbeResult = 'playable' | 'unplayable' | 'unknown';
export type CinemaVideoProbePriority = 'automatic' | 'manual';

export function cinemaAutomaticProbeCandidates<T extends { id: string; kind: string }>(
  media: readonly T[],
  selectedMediaId: string | null,
  backgroundMediaId: string | null,
  newlyAddedMediaIds: Iterable<string> = [],
  isPlaying = false,
): T[] {
  if (isPlaying) return [];
  const byId = new Map(media.filter((item) => item.kind === 'LOCAL').map((item) => [item.id, item]));
  const ids = new Set<string>();
  if (selectedMediaId) ids.add(selectedMediaId);
  if (backgroundMediaId) ids.add(backgroundMediaId);
  for (const id of newlyAddedMediaIds) ids.add(id);
  return [...ids].flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
}

type ProbeVideo = Pick<HTMLVideoElement,
  'muted' | 'preload' | 'src' | 'videoWidth' | 'onloadeddata' | 'onerror' | 'load' | 'pause' | 'removeAttribute' | 'remove' | 'setAttribute' | 'tabIndex'> & {
    style: Pick<CSSStyleDeclaration, 'cssText'>;
  };

export function cinemaPreviewSource(media: { id: string; kind: string }): string {
  return media.kind === 'DRIVE'
    ? `/cinema/stream/${encodeURIComponent(media.id)}`
    : `/cinema/media/${encodeURIComponent(media.id)}`;
}

export function probeCinemaVideo(source: string, timeoutMs = 6_000, signal?: AbortSignal): Promise<CinemaVideoProbeResult> {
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
      signal?.removeEventListener('abort', onAbort);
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
    const onAbort = () => finish('unknown');

    video.onloadeddata = () => finish(video.videoWidth > 0 ? 'playable' : 'unplayable');
    video.onerror = () => finish('unplayable');
    signal?.addEventListener('abort', onAbort, { once: true });
    timer = setTimeout(() => finish('unknown'), timeoutMs);
    if (signal?.aborted) {
      finish('unknown');
      return;
    }
    try {
      video.src = source;
      video.load();
    } catch {
      finish('unplayable');
    }
  });
}

export function createCinemaVideoProbeSession(
  probe: (source: string, signal?: AbortSignal) => Promise<CinemaVideoProbeResult> = (source, signal) => probeCinemaVideo(source, 6_000, signal),
) {
  type Request = {
    mediaId: string;
    source: string;
    priority: CinemaVideoProbePriority;
    force: boolean;
    promise: Promise<CinemaVideoProbeResult>;
    resolve: (result: CinemaVideoProbeResult) => void;
    controller: AbortController;
  };
  const playable = new Set<string>();
  const automaticQueue: Request[] = [];
  const manualQueue: Request[] = [];
  const automaticById = new Map<string, Request>();
  const manualById = new Map<string, Request>();
  let active: Request | null = null;
  let automaticPaused = false;

  const removeFromQueue = (queue: Request[], request: Request) => {
    const index = queue.indexOf(request);
    if (index >= 0) queue.splice(index, 1);
  };
  const drain = () => {
    if (active) return;
    const request = manualQueue.shift() ?? (automaticPaused ? undefined : automaticQueue.shift());
    if (!request) return;
    active = request;
    void Promise.resolve().then(() => probe(request.source, request.controller.signal)).catch(() => 'unplayable' as const).then((result) => {
      if (result === 'playable') playable.add(request.mediaId);
      request.resolve(result);
      if (request.priority === 'manual') manualById.delete(request.mediaId);
      else automaticById.delete(request.mediaId);
      active = null;
      drain();
    });
  };

  return {
    check(mediaId: string, source: string, options: { priority?: CinemaVideoProbePriority; force?: boolean } = {}): Promise<CinemaVideoProbeResult> {
      const priority = options.priority ?? 'automatic';
      const force = options.force ?? false;
      if (!force && playable.has(mediaId)) return Promise.resolve('playable');

      const samePriorityRequest = priority === 'manual' ? manualById.get(mediaId) : automaticById.get(mediaId);
      if (samePriorityRequest) return samePriorityRequest.promise;
      const currentRequest = automaticById.get(mediaId);
      if (priority === 'manual' && currentRequest) {
        if (active === currentRequest) {
          if (!force && !currentRequest.controller.signal.aborted) return currentRequest.promise;
        } else {
          removeFromQueue(automaticQueue, currentRequest);
          automaticById.delete(mediaId);
          currentRequest.priority = 'manual';
          currentRequest.force = force;
          manualById.set(mediaId, currentRequest);
          manualQueue.unshift(currentRequest);
          drain();
          return currentRequest.promise;
        }
      }
      if (priority === 'automatic' && active?.mediaId === mediaId) return active.promise;

      let resolve!: (result: CinemaVideoProbeResult) => void;
      const promise = new Promise<CinemaVideoProbeResult>((finish) => { resolve = finish; });
      const request: Request = { mediaId, source, priority, force, promise, resolve, controller: new AbortController() };
      if (priority === 'manual') {
        manualById.set(mediaId, request);
        manualQueue.unshift(request);
      } else {
        automaticById.set(mediaId, request);
        automaticQueue.push(request);
      }
      drain();
      return promise;
    },
    has(mediaId: string) {
      return playable.has(mediaId);
    },
    setAutomaticPaused(paused: boolean) {
      automaticPaused = paused;
      if (paused && active?.priority === 'automatic') active.controller.abort();
      else if (!paused) drain();
    },
  };
}
