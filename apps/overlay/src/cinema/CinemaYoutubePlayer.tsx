import { useEffect, useRef } from 'react';
import {
  cinemaPlaybackPositionMs, shouldDeferCinemaYoutubeError, shouldIgnoreCinemaYoutubeError,
  shouldRetryCinemaYoutubeError,
  shouldIssueCinemaYoutubeSeek,
} from './cinemaViewState';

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

function reportReady(mediaId: string, durationSeconds: number) {
  const durationMs = Math.round(durationSeconds * 1_000);
  if (!Number.isSafeInteger(durationMs) || durationMs < 1_000 || durationMs > 43_200_000) return false;
  void fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/ready`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ durationMs }),
  }).catch(() => undefined);
  return true;
}

function reportError(mediaId: string, code?: number, positionMs?: number) {
  const body = code === undefined ? {} : { code, positionMs };
  void fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/player-error`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  }).catch(() => undefined);
}

function serverPositionMs(current: { state: 'LOADING' | 'PLAYING' | 'PAUSED'; positionMs: number; durationMs: number | null; startsAtServerMs: number | null; clockOffsetMs: number }) {
  return cinemaPlaybackPositionMs({ ...current, serverNowMs: Date.now() + current.clockOffsetMs });
}

export function CinemaYoutubePlayer({
  mediaId, remoteId, state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted, volumePercent = 100,
  mcVoiceActive = false, isGlobal = false, playbackSuppressed = false, onFailure,
}: {
  mediaId: string;
  remoteId: string;
  state: 'LOADING' | 'PLAYING' | 'PAUSED';
  positionMs: number;
  durationMs: number | null;
  startsAtServerMs: number | null;
  clockOffsetMs: number;
  muted: boolean;
  volumePercent?: number;
  mcVoiceActive?: boolean;
  isGlobal?: boolean;
  playbackSuppressed?: boolean;
  onFailure: () => void;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YoutubePlayer | null>(null);
  const playerReady = useRef(false);
  const reportedReady = useRef(false);
  const reportedError = useRef(false);
  const failureCallback = useRef(onFailure);
  failureCallback.current = onFailure;
  const playbackCommand = useRef<boolean | null>(null);
  const lastPlaybackStart = useRef<number | null>(null);
  const lastSeekKey = useRef<string | null>(null);
  const lastSeekAtMs = useRef<number | null>(null);
  const retryPending = useRef(false);
  const deferredYoutubeError = useRef<YoutubePlayerErrorEvent | null>(null);
  const deferredUnknownYoutubeError = useRef(false);
  const youtubeErrorHandler = useRef<((event?: YoutubePlayerErrorEvent) => boolean) | null>(null);
  const muteCommand = useRef<boolean | null>(null);
  const volumeTarget = useRef<number | null>(null);
  const volumeValue = useRef(100);
  const volumeTimer = useRef(0);
  const playbackState = useRef({ state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted, volumePercent, mcVoiceActive, playbackSuppressed });
  playbackState.current = { state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted, volumePercent, mcVoiceActive, playbackSuppressed };
  const consumeDeferredYoutubeError = () => {
    if (!deferredYoutubeError.current && !deferredUnknownYoutubeError.current) return false;
    const event = deferredYoutubeError.current ?? undefined;
    deferredYoutubeError.current = null;
    deferredUnknownYoutubeError.current = false;
    return youtubeErrorHandler.current?.(event) ?? false;
  };
  const seekToServerPosition = (instance: YoutubePlayer, current: typeof playbackState.current, shouldPlay: boolean) => {
    if (current.playbackSuppressed) {
      lastSeekKey.current = null;
      lastSeekAtMs.current = null;
      return;
    }
    const targetMs = cinemaPlaybackPositionMs({ ...current, serverNowMs: Date.now() + current.clockOffsetMs });
    const currentMs = instance.getCurrentTime() * 1_000;
    const seekKey = `${current.state}:${shouldPlay}:${current.startsAtServerMs ?? 'none'}:${current.positionMs}`;
    const nowMs = Date.now();
    if (!shouldIssueCinemaYoutubeSeek({
      currentMs, targetMs, lastSeekKey: lastSeekKey.current, lastSeekAtMs: lastSeekAtMs.current, seekKey, nowMs,
    })) return;
    instance.seekTo(targetMs / 1_000, true);
    lastSeekKey.current = seekKey;
    lastSeekAtMs.current = nowMs;
  };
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
    let retryCount = 0;
    let retryError: YoutubePlayerErrorEvent | null = null;
    let issuingDeliberatePause = false;
    playerReady.current = false;
    reportedReady.current = false;
    reportedError.current = false;
    muteCommand.current = null;
    volumeTarget.current = null;
    volumeValue.current = 100;
    if (volumeTimer.current) window.clearInterval(volumeTimer.current);
    volumeTimer.current = 0;
    retryPending.current = false;
    const cancelPendingRetryForHiddenPause = () => {
      if (!retryTimer) return;
      window.clearTimeout(retryTimer);
      retryTimer = 0;
      retryPending.current = false;
      retryCount = Math.max(0, retryCount - 1);
      if (retryError) deferredYoutubeError.current = retryError;
      retryError = null;
    };
    const fail = (errorCode?: number, positionMs = serverPositionMs(playbackState.current)) => {
      if (!active || reportedError.current) return;
      if (shouldDeferCinemaYoutubeError(playbackState.current.playbackSuppressed, issuingDeliberatePause)) {
        deferredUnknownYoutubeError.current = true;
        return;
      }
      reportedError.current = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      retryTimer = 0;
      if (stableTimer) window.clearTimeout(stableTimer);
      stableTimer = 0;
      reportError(mediaId, errorCode, positionMs);
      failureCallback.current();
    };
    const handleError = (event?: YoutubePlayerErrorEvent): boolean => {
      if (!active) return false;
      if (shouldIgnoreCinemaYoutubeError(issuingDeliberatePause)) return false;
      if (shouldDeferCinemaYoutubeError(playbackState.current.playbackSuppressed, issuingDeliberatePause)) {
        if (!event) deferredUnknownYoutubeError.current = true;
        else if (!deferredYoutubeError.current || (deferredYoutubeError.current.data === 5 && event.data !== 5))
          deferredYoutubeError.current = event;
        return true;
      }
      if (!event) { fail(); return true; }
      const errorPositionMs = serverPositionMs(playbackState.current);
      if (!shouldRetryCinemaYoutubeError(event.data, retryCount)) {
        fail(event.data, errorPositionMs);
        return true;
      }
      if (retryTimer) return true;
      retryCount += 1;
      retryError = event;
      retryPending.current = true;
      if (stableTimer) window.clearTimeout(stableTimer);
      stableTimer = 0;
      retryTimer = window.setTimeout(() => {
        retryTimer = 0;
        retryPending.current = false;
        if (!active) return;
        const current = playbackState.current;
        const pendingError = retryError;
        retryError = null;
        if (current.playbackSuppressed) {
          retryCount = Math.max(0, retryCount - 1);
          if (pendingError) deferredYoutubeError.current = pendingError;
          return;
        }
        if (current.state === 'PLAYING') {
          playbackCommand.current = true;
          lastPlaybackStart.current = current.startsAtServerMs;
        }
        event.target.loadVideoById(remoteId, serverPositionMs(current) / 1_000);
      }, 2_000);
      return true;
    };
    youtubeErrorHandler.current = handleError;
    void loadYoutubeApi().then((api) => {
      if (!active || !mount.current) return;
      const instance = new api.Player(mount.current, {
        videoId: remoteId,
        playerVars: { autoplay: 0, controls: 0, playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: (event) => {
            if (!active) return;
            playerReady.current = true;
            applyMuteState(event.target, playbackState.current.muted);
            applyVolumeState(event.target, playbackState.current.volumePercent, playbackState.current.mcVoiceActive);
            const seconds = event.target.getDuration();
            if (!reportedReady.current && Number.isFinite(seconds) && seconds > 0)
              reportedReady.current = reportReady(mediaId, seconds);
          },
          onError: handleError,
          onStateChange: (event) => {
            if (event.data !== 1) {
              if (playbackState.current.playbackSuppressed) cancelPendingRetryForHiddenPause();
              if (stableTimer) window.clearTimeout(stableTimer);
              stableTimer = 0;
              return;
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
          const seconds = instance.getDuration();
          if (Number.isFinite(seconds) && seconds > 0) reportedReady.current = reportReady(mediaId, seconds);
        }
        const current = playbackState.current;
        if (!current.playbackSuppressed && consumeDeferredYoutubeError()) return;
        if (current.playbackSuppressed) cancelPendingRetryForHiddenPause();
        else if (retryPending.current) return;
        applyMuteState(instance, current.muted);
        applyVolumeState(instance, current.volumePercent, current.mcVoiceActive);
        const serverNow = Date.now() + current.clockOffsetMs;
        const shouldPlay = current.state === 'PLAYING' && !current.playbackSuppressed
          && (current.startsAtServerMs ?? serverNow) <= serverNow;
        seekToServerPosition(instance, current, shouldPlay);
        const newPlaybackStart = shouldPlay && current.startsAtServerMs !== null
          && lastPlaybackStart.current !== current.startsAtServerMs;
        if (playbackCommand.current !== shouldPlay || newPlaybackStart) {
          playbackCommand.current = shouldPlay;
          if (shouldPlay) {
            lastPlaybackStart.current = current.startsAtServerMs;
            instance.playVideo();
          } else {
            if (current.playbackSuppressed) {
              cancelPendingRetryForHiddenPause();
              if (stableTimer) window.clearTimeout(stableTimer);
              stableTimer = 0;
              issuingDeliberatePause = true;
              try {
                instance.pauseVideo();
              } finally {
                issuingDeliberatePause = false;
              }
            } else {
              instance.pauseVideo();
            }
          }
        }
      };
      sync();
      syncTimer = window.setInterval(sync, 250);
    }).catch(() => fail());
    return () => {
      active = false;
      youtubeErrorHandler.current = null;
      deferredYoutubeError.current = null;
      deferredUnknownYoutubeError.current = false;
      retryPending.current = false;
      playerReady.current = false;
      window.clearInterval(syncTimer);
      if (retryTimer) window.clearTimeout(retryTimer);
      if (stableTimer) window.clearTimeout(stableTimer);
      player.current?.destroy();
      player.current = null;
      playbackCommand.current = null;
      lastPlaybackStart.current = null;
      lastSeekKey.current = null;
      lastSeekAtMs.current = null;
      muteCommand.current = null;
      if (volumeTimer.current) window.clearInterval(volumeTimer.current);
      volumeTimer.current = 0;
      volumeTarget.current = null;
    };
  }, [mediaId, remoteId]);

  useEffect(() => {
    const instance = player.current;
    if (!instance || !playerReady.current) return;
    if (!playbackSuppressed && consumeDeferredYoutubeError()) return;
    if (retryPending.current) return;
    applyMuteState(instance, muted);
    const serverNow = Date.now() + clockOffsetMs;
    const shouldPlay = state === 'PLAYING' && !playbackSuppressed && (startsAtServerMs ?? serverNow) <= serverNow;
    seekToServerPosition(instance, playbackState.current, shouldPlay);
    const newPlaybackStart = shouldPlay && startsAtServerMs !== null && lastPlaybackStart.current !== startsAtServerMs;
    if (playbackCommand.current !== shouldPlay || newPlaybackStart) {
      playbackCommand.current = shouldPlay;
      if (shouldPlay) {
        lastPlaybackStart.current = startsAtServerMs;
        instance.playVideo();
      }
      else instance.pauseVideo();
    }
  }, [clockOffsetMs, durationMs, mcVoiceActive, muted, playbackSuppressed, positionMs, startsAtServerMs, state, volumePercent]);

  return <div className={`cinema-screen-youtube ${isGlobal ? 'is-global' : ''}`} data-testid="cinema-youtube-player" data-media-id={mediaId}>
    <div ref={mount} data-video-id={remoteId} />
  </div>;
}
