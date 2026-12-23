import { useEffect, useRef } from 'react';

type YoutubePlayer = {
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  loadVideoById(videoId: string, startSeconds?: number): void;
  playVideo(): void;
  pauseVideo(): void;
  setVolume?(volume: number): void;
  mute?(): void;
  unMute?(): void;
  unloadModule?(moduleName: string): void;
  destroy(): void;
};
type YoutubePlayerEvent = { target: YoutubePlayer };
type YoutubePlayerErrorEvent = YoutubePlayerEvent & { data: number };
type YoutubePlayerStateEvent = YoutubePlayerEvent & { data: number };
type YoutubeApi = {
  Player: new (element: HTMLElement, options: {
    videoId: string;
    playerVars: Record<string, number | string>;
    events: {
      onReady: (event: YoutubePlayerEvent) => void;
      onError: (event: YoutubePlayerErrorEvent) => void;
      onStateChange: (event: YoutubePlayerStateEvent) => void;
    };
  }) => YoutubePlayer;
};

export function cinemaYoutubePlayerVars(origin: string): Record<string, number | string> {
  return {
    autoplay: 0,
    controls: 0,
    playsinline: 1,
    rel: 0,
    origin,
  };
}

/**
 * Best-effort caption suppression for YouTube players. `unloadModule('captions')`
 * is undocumented; failures must never interrupt playback.
 */
export function createYoutubeCaptionSuppressor(
  schedule: (callback: () => void, delayMs: number) => number = (callback, delayMs) => window.setTimeout(callback, delayMs),
  cancel: (timer: number) => void = (timer) => window.clearTimeout(timer),
) {
  let retryTimer: number | null = null;
  let disposed = false;
  const unloadCaptions = (instance: YoutubePlayer) => {
    try {
      instance.unloadModule?.('captions');
    } catch {
      // This undocumented best-effort command must not interrupt video playback.
    }
  };

  return {
    playing(instance: YoutubePlayer) {
      if (disposed) return;
      if (retryTimer !== null) cancel(retryTimer);
      unloadCaptions(instance);
      retryTimer = schedule(() => {
        retryTimer = null;
        if (!disposed) unloadCaptions(instance);
      }, 3_000);
    },
    dispose() {
      disposed = true;
      if (retryTimer !== null) cancel(retryTimer);
      retryTimer = null;
    },
  };
}

declare global {
  interface Window {
    YT?: YoutubeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let youtubeApiPromise: Promise<YoutubeApi> | null = null;

function loadYoutubeApi(): Promise<YoutubeApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise<YoutubeApi>((resolve, reject) => {
    let settled = false;
    const previousReady = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => fail(new Error('Hết thời gian tải YouTube IFrame API.')), 20_000);
    const restoreCallback = () => {
      if (window.onYouTubeIframeAPIReady === onReady) window.onYouTubeIframeAPIReady = previousReady;
    };
    const fail = (error: Error) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      restoreCallback();
      youtubeApiPromise = null;
      reject(error);
    };
    const onReady = () => {
      try { previousReady?.(); } catch { /* Other page integrations must not block the Cinema player. */ }
      const api = window.YT;
      if (!api?.Player) { fail(new Error('YouTube IFrame API không sẵn sàng.')); return; }
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      restoreCallback();
      resolve(api);
    };
    window.onYouTubeIframeAPIReady = onReady;
    let script = document.querySelector<HTMLScriptElement>('script[data-cinema-youtube-api]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.dataset.cinemaYoutubeApi = 'true';
    }
    script.addEventListener('error', () => fail(new Error('Không tải được YouTube IFrame API.')), { once: true });
    if (!script.isConnected) document.head.append(script);
  });
  return youtubeApiPromise;
}

function reportReady(mediaId: string, durationSeconds: number, isLive: boolean) {
  if (isLive) {
    void fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/ready`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ durationMs: null }),
    }).catch(() => undefined);
    return true;
  }
  const durationMs = Math.round(durationSeconds * 1_000);
  if (!Number.isSafeInteger(durationMs) || durationMs < 1_000 || durationMs > 43_200_000) return false;
  void fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/ready`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ durationMs }),
  }).catch(() => undefined);
  return true;
}

function reportError(mediaId: string, code?: number, positionMs?: number, attemptCount = 1) {
  const body = { ...(code === undefined ? {} : { code, positionMs }), attemptCount };
  void fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/player-error`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }).catch(() => undefined);
}

function serverPositionMs(current: { state: 'LOADING' | 'PLAYING' | 'PAUSED'; positionMs: number; durationMs: number | null; startsAtServerMs: number | null; clockOffsetMs: number }) {
  const serverNow = Date.now() + current.clockOffsetMs;
  const startsAt = current.startsAtServerMs ?? serverNow;
  const elapsed = current.state === 'PLAYING' && startsAt <= serverNow ? Math.max(0, serverNow - startsAt) : 0;
  return Math.min(current.durationMs ?? Number.MAX_SAFE_INTEGER, Math.max(0, Math.floor(current.positionMs + elapsed)));
}

export function CinemaYoutubePlayer({
  mediaId, remoteId, isLive = false, state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted, volumePercent = 100,
  mcVoiceActive = false, isGlobal = false, onFailure,
  onRetryingChange,
}: {
  mediaId: string;
  remoteId: string;
  isLive?: boolean;
  state: 'LOADING' | 'PLAYING' | 'PAUSED';
  positionMs: number;
  durationMs: number | null;
  startsAtServerMs: number | null;
  clockOffsetMs: number;
  muted: boolean;
  volumePercent?: number;
  mcVoiceActive?: boolean;
  isGlobal?: boolean;
  onFailure: () => void;
  onRetryingChange?: (retrying: boolean) => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YoutubePlayer | null>(null);
  const playerReady = useRef(false);
  const reportedReady = useRef(false);
  const reportedError = useRef(false);
  const failureCallback = useRef(onFailure);
  failureCallback.current = onFailure;
  const retryingCallback = useRef(onRetryingChange);
  retryingCallback.current = onRetryingChange;
  const playbackCommand = useRef<boolean | null>(null);
  const lastPlaybackStart = useRef<number | null>(null);
  const muteCommand = useRef<boolean | null>(null);
  const volumeTarget = useRef<number | null>(null);
  const volumeValue = useRef(100);
  const volumeTimer = useRef(0);
  const playbackState = useRef({ state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted, volumePercent, mcVoiceActive });
  playbackState.current = { state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted, volumePercent, mcVoiceActive };
  const applyMuteState = (instance: YoutubePlayer, nextMuted: boolean) => {
    if (muteCommand.current === nextMuted) return;
    muteCommand.current = nextMuted;
    if (nextMuted) instance.mute?.();
    else instance.unMute?.();
  };
  const applyVolumeState = (instance: YoutubePlayer, nextPercent: number, voiceActive: boolean) => {
    const base = Math.max(0, Math.min(100, Number.isFinite(nextPercent) ? nextPercent : 100));
    const target = Math.round(base * (voiceActive ? 0.3 : 1));
    if (volumeTarget.current === target) return;
    volumeTarget.current = target;
    if (volumeTimer.current) window.clearInterval(volumeTimer.current);
    const initial = volumeValue.current;
    const startedAt = Date.now();
    const durationMs = voiceActive ? 80 : 450;
    const sync = () => {
      const progress = Math.min(1, (Date.now() - startedAt) / durationMs);
      const next = Math.round(initial + (target - initial) * progress);
      instance.setVolume?.(next);
      volumeValue.current = next;
      if (progress >= 1) {
        window.clearInterval(volumeTimer.current);
        volumeTimer.current = 0;
      }
    };
    sync();
    if (initial !== target) volumeTimer.current = window.setInterval(sync, 20);
  };

  useEffect(() => {
    let active = true;
    let syncTimer = 0;
    let retryTimer = 0;
    let stableTimer = 0;
    const captionSuppressor = createYoutubeCaptionSuppressor();
    let retryCount = 0;
    let liveHasPlayed = false;
    let liveStartedAtMs = 0;
    let liveCatchUpBaseline: { playerTimeSeconds: number; wallClockMs: number } | null = null;
    let liveLastCatchUpAtMs = Number.NEGATIVE_INFINITY;
    let liveResumeEdgeJumpPending = false;
    let liveEndedReconnectAtMs: number | null = null;
    let liveEndedReconnectPending = false;
    let lastLiveTimeSeconds: number | null = null;
    let lastLiveProgressAtMs = 0;
    playerReady.current = false;
    reportedReady.current = false;
    reportedError.current = false;
    retryingCallback.current?.(false);
    muteCommand.current = null;
    volumeTarget.current = null;
    volumeValue.current = 100;
    if (volumeTimer.current) window.clearInterval(volumeTimer.current);
    volumeTimer.current = 0;
    const fail = (errorCode?: number, positionMs = serverPositionMs(playbackState.current), attemptCount = 1) => {
      if (!active || reportedError.current) return;
      reportedError.current = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      retryTimer = 0;
      if (stableTimer) window.clearTimeout(stableTimer);
      stableTimer = 0;
      reportError(mediaId, errorCode, positionMs, attemptCount);
      failureCallback.current();
    };
    const notifyRetry = (code: number | undefined, attemptCount: number, retryEvent: 'ERROR' | 'RECONNECT') => {
      void fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/player-retry`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...(code === undefined ? {} : { code }), attemptCount, event: retryEvent }),
      }).catch(() => undefined);
    };
    const loadLiveWithoutStartSeconds = (instance: YoutubePlayer) => {
      liveResumeEdgeJumpPending = true;
      lastLiveTimeSeconds = null;
      lastLiveProgressAtMs = Date.now();
      instance.loadVideoById(remoteId);
    };
    const scheduleLiveRetry = (errorCode: number | undefined, instance: YoutubePlayer) => {
      if (!active || retryTimer) return;
      retryCount += 1;
      const delayMs = retryCount === 1 ? 2_000 : retryCount === 2 ? 5_000 : retryCount === 3 ? 10_000 : 15_000;
      retryingCallback.current?.(true);
      notifyRetry(errorCode, retryCount, 'ERROR');
      if (stableTimer) window.clearTimeout(stableTimer);
      stableTimer = 0;
      retryTimer = window.setTimeout(() => {
        retryTimer = 0;
        if (!active) return;
        const current = playbackState.current;
        notifyRetry(errorCode, retryCount, 'RECONNECT');
        loadLiveWithoutStartSeconds(instance);
        if (current.state !== 'PLAYING') instance.pauseVideo();
      }, delayMs);
    };
    const handleError = (event?: YoutubePlayerErrorEvent) => {
      if (!active) return;
      if (!event) { fail(); return; }
      const errorPositionMs = serverPositionMs(playbackState.current);
      if (isLive && event.data === 5) {
        scheduleLiveRetry(event.data, event.target);
        return;
      }
      if (event.data !== 5 || retryCount >= 3) {
        fail(event.data, errorPositionMs, retryCount + 1);
        return;
      }
      if (retryTimer) return;
      retryCount += 1;
      if (stableTimer) window.clearTimeout(stableTimer);
      stableTimer = 0;
      retryTimer = window.setTimeout(() => {
        retryTimer = 0;
        if (!active) return;
        const current = playbackState.current;
        event.target.loadVideoById(remoteId, serverPositionMs(current) / 1_000);
      }, 2_000);
    };
    void loadYoutubeApi().then((api) => {
      if (!active || !mount.current) return;
      const instance = new api.Player(mount.current, {
        videoId: remoteId,
        playerVars: cinemaYoutubePlayerVars(window.location.origin),
        events: {
          onReady: (event) => {
            if (!active) return;
            playerReady.current = true;
            applyMuteState(event.target, playbackState.current.muted);
            applyVolumeState(event.target, playbackState.current.volumePercent, playbackState.current.mcVoiceActive);
            if (!reportedReady.current && isLive) reportedReady.current = reportReady(mediaId, 0, true);
            else if (!reportedReady.current) {
              const seconds = event.target.getDuration();
              if (Number.isFinite(seconds) && seconds > 0) reportedReady.current = reportReady(mediaId, seconds, false);
            }
          },
          onError: handleError,
          onStateChange: (event) => {
            if (event.data === 1) captionSuppressor.playing(event.target);
            if (isLive && event.data === 0) {
              const nowMs = Date.now();
              if (liveEndedReconnectPending) return;
              if (liveEndedReconnectAtMs !== null && nowMs - liveEndedReconnectAtMs <= 30_000) {
                retryingCallback.current?.(false);
                void fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/ended`, { method: 'POST' }).catch(() => undefined);
              } else {
                liveEndedReconnectAtMs = null;
                liveEndedReconnectPending = true;
                if (retryTimer) window.clearTimeout(retryTimer);
                retryTimer = 0;
                if (stableTimer) window.clearTimeout(stableTimer);
                stableTimer = 0;
                retryingCallback.current?.(true);
                notifyRetry(undefined, Math.max(1, retryCount + 1), 'RECONNECT');
                loadLiveWithoutStartSeconds(event.target);
                if (playbackState.current.state !== 'PLAYING') event.target.pauseVideo();
              }
              return;
            }
            if (event.data !== 1) {
              if (stableTimer) window.clearTimeout(stableTimer);
              stableTimer = 0;
              return;
            }
            if (isLive) {
              retryingCallback.current?.(false);
              if (liveEndedReconnectPending && playbackState.current.state === 'PLAYING') {
                liveEndedReconnectPending = false;
                liveEndedReconnectAtMs = Date.now();
              }
              if (liveResumeEdgeJumpPending && playbackState.current.state === 'PLAYING') {
                event.target.seekTo(1e9, true);
                liveResumeEdgeJumpPending = false;
                lastLiveTimeSeconds = event.target.getCurrentTime();
                lastLiveProgressAtMs = Date.now();
              }
            }
            if (stableTimer) window.clearTimeout(stableTimer);
            stableTimer = window.setTimeout(() => {
              retryCount = 0;
              stableTimer = 0;
            }, 15_000);
          },
        },
      });
      player.current = instance;
      const sync = () => {
        if (!playerReady.current) return;
        if (!reportedReady.current) {
          if (isLive) reportedReady.current = reportReady(mediaId, 0, true);
          else {
            const seconds = instance.getDuration();
            if (Number.isFinite(seconds) && seconds > 0) reportedReady.current = reportReady(mediaId, seconds, false);
          }
        }
        const current = playbackState.current;
        applyMuteState(instance, current.muted);
        applyVolumeState(instance, current.volumePercent, current.mcVoiceActive);
        const serverNow = Date.now() + current.clockOffsetMs;
        const shouldPlay = current.state === 'PLAYING' && (current.startsAtServerMs ?? serverNow) <= serverNow;
        const elapsed = shouldPlay ? Math.max(0, serverNow - (current.startsAtServerMs ?? serverNow)) : 0;
        const targetMs = Math.min(current.durationMs ?? Number.MAX_SAFE_INTEGER, current.positionMs + elapsed);
        if (isLive) {
          const nowMs = Date.now();
          const currentSeconds = instance.getCurrentTime();
          if (shouldPlay) {
            if (liveStartedAtMs === 0) liveStartedAtMs = nowMs;
            if (lastLiveTimeSeconds === null || currentSeconds > lastLiveTimeSeconds + 0.05) lastLiveProgressAtMs = nowMs;
            lastLiveTimeSeconds = currentSeconds;
            if (liveCatchUpBaseline === null && nowMs - liveStartedAtMs >= 15_000 && nowMs - lastLiveProgressAtMs <= 1_000) {
              liveCatchUpBaseline = { playerTimeSeconds: currentSeconds, wallClockMs: nowMs };
            } else if (liveCatchUpBaseline !== null) {
              const wallElapsedMs = nowMs - liveCatchUpBaseline.wallClockMs;
              const playerElapsedMs = Math.max(0, (currentSeconds - liveCatchUpBaseline.playerTimeSeconds) * 1_000);
              const driftMs = Math.max(0, wallElapsedMs - playerElapsedMs);
              if (driftMs > 20_000 && nowMs - liveLastCatchUpAtMs >= 30_000) {
                instance.seekTo(1e9, true);
                liveResumeEdgeJumpPending = false;
                liveCatchUpBaseline = { playerTimeSeconds: instance.getCurrentTime(), wallClockMs: nowMs };
                liveLastCatchUpAtMs = nowMs;
                lastLiveTimeSeconds = instance.getCurrentTime();
                lastLiveProgressAtMs = nowMs;
              }
            }
            if (lastLiveProgressAtMs > 0 && nowMs - lastLiveProgressAtMs > 8_000 && !retryTimer)
              scheduleLiveRetry(undefined, instance);
          } else {
            liveStartedAtMs = 0;
            liveCatchUpBaseline = null;
            lastLiveTimeSeconds = null;
            lastLiveProgressAtMs = 0;
          }
          const newPlaybackStart = shouldPlay && current.startsAtServerMs !== null
            && lastPlaybackStart.current !== current.startsAtServerMs;
          if (newPlaybackStart) {
            if (liveHasPlayed) liveResumeEdgeJumpPending = true;
            liveHasPlayed = true;
            lastPlaybackStart.current = current.startsAtServerMs;
          }
          if (playbackCommand.current !== shouldPlay || newPlaybackStart) {
            playbackCommand.current = shouldPlay;
            if (shouldPlay) instance.playVideo();
            else instance.pauseVideo();
          }
          return;
        }
        const currentSeconds = instance.getCurrentTime();
        if (Number.isFinite(currentSeconds) && Math.abs(currentSeconds * 1_000 - targetMs) > 750)
          instance.seekTo(targetMs / 1_000, true);
        const newPlaybackStart = shouldPlay && current.startsAtServerMs !== null
          && lastPlaybackStart.current !== current.startsAtServerMs;
        if (playbackCommand.current !== shouldPlay || newPlaybackStart) {
          playbackCommand.current = shouldPlay;
          if (shouldPlay) {
            lastPlaybackStart.current = current.startsAtServerMs;
            instance.playVideo();
          }
          else instance.pauseVideo();
        }
      };
      sync();
      syncTimer = window.setInterval(sync, 250);
    }).catch(() => fail());
    return () => {
      active = false;
      playerReady.current = false;
      window.clearInterval(syncTimer);
      if (retryTimer) window.clearTimeout(retryTimer);
      if (stableTimer) window.clearTimeout(stableTimer);
      captionSuppressor.dispose();
      player.current?.destroy();
      player.current = null;
      playbackCommand.current = null;
      lastPlaybackStart.current = null;
      muteCommand.current = null;
      if (volumeTimer.current) window.clearInterval(volumeTimer.current);
      volumeTimer.current = 0;
      volumeTarget.current = null;
      retryingCallback.current?.(false);
    };
  }, [isLive, mediaId, remoteId]);

  useEffect(() => {
    const instance = player.current;
    if (!instance || !playerReady.current) return;
    applyMuteState(instance, muted);
    applyVolumeState(instance, volumePercent, mcVoiceActive);
    if (isLive) return;
    const serverNow = Date.now() + clockOffsetMs;
    const shouldPlay = state === 'PLAYING' && (startsAtServerMs ?? serverNow) <= serverNow;
    const elapsed = shouldPlay ? Math.max(0, serverNow - (startsAtServerMs ?? serverNow)) : 0;
    const targetMs = Math.min(durationMs ?? Number.MAX_SAFE_INTEGER, positionMs + elapsed);
    const currentSeconds = instance.getCurrentTime();
    if (Number.isFinite(currentSeconds) && Math.abs(currentSeconds * 1_000 - targetMs) > 750)
      instance.seekTo(targetMs / 1_000, true);
    const newPlaybackStart = shouldPlay && startsAtServerMs !== null && lastPlaybackStart.current !== startsAtServerMs;
    if (playbackCommand.current !== shouldPlay || newPlaybackStart) {
      playbackCommand.current = shouldPlay;
      if (shouldPlay) {
        lastPlaybackStart.current = startsAtServerMs;
        instance.playVideo();
      }
      else instance.pauseVideo();
    }
  }, [clockOffsetMs, durationMs, isLive, mcVoiceActive, muted, positionMs, startsAtServerMs, state, volumePercent]);

  return <div className={`cinema-screen-youtube ${isGlobal ? 'is-global' : ''}`} data-testid="cinema-youtube-player" data-media-id={mediaId}>
    <div ref={mount} data-video-id={remoteId} />
  </div>;
}
