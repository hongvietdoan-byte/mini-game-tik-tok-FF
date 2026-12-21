import { useEffect, useRef } from 'react';

type YoutubePlayer = {
  getCurrentTime(): number;
  getDuration(): number;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  pauseVideo(): void;
  mute?(): void;
  unMute?(): void;
  destroy(): void;
};
type YoutubePlayerEvent = { target: YoutubePlayer };
type YoutubeApi = {
  Player: new (element: HTMLElement, options: {
    videoId: string;
    playerVars: Record<string, number | string>;
    events: { onReady: (event: YoutubePlayerEvent) => void; onError: () => void };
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

function reportError(mediaId: string) {
  void fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/player-error`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
  }).catch(() => undefined);
}

export function CinemaYoutubePlayer({
  mediaId, remoteId, state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted, isGlobal = false, onFailure,
}: {
  mediaId: string;
  remoteId: string;
  state: 'LOADING' | 'PLAYING' | 'PAUSED';
  positionMs: number;
  durationMs: number | null;
  startsAtServerMs: number | null;
  clockOffsetMs: number;
  muted: boolean;
  isGlobal?: boolean;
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
  const muteCommand = useRef<boolean | null>(null);
  const playbackState = useRef({ state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted });
  playbackState.current = { state, positionMs, durationMs, startsAtServerMs, clockOffsetMs, muted };
  const applyMuteState = (instance: YoutubePlayer, nextMuted: boolean) => {
    if (muteCommand.current === nextMuted) return;
    muteCommand.current = nextMuted;
    if (nextMuted) instance.mute?.();
    else instance.unMute?.();
  };

  useEffect(() => {
    let active = true;
    let syncTimer = 0;
    playerReady.current = false;
    reportedReady.current = false;
    reportedError.current = false;
    muteCommand.current = null;
    const fail = () => {
      if (!active || reportedError.current) return;
      reportedError.current = true;
      reportError(mediaId);
      failureCallback.current();
    };
    void loadYoutubeApi().then((api) => {
      if (!active || !mount.current) return;
      const instance = new api.Player(mount.current, {
        videoId: remoteId,
        playerVars: { autoplay: 0, controls: 0, playsinline: 1, rel: 0, origin: window.location.origin },
        events: {
          onReady: (event) => {
            if (!active) return;
            playerReady.current = true;
            const seconds = event.target.getDuration();
            if (!reportedReady.current && Number.isFinite(seconds) && seconds > 0)
              reportedReady.current = reportReady(mediaId, seconds);
          },
          onError: fail,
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
        applyMuteState(instance, current.muted);
        const serverNow = Date.now() + current.clockOffsetMs;
        const shouldPlay = current.state === 'PLAYING' && (current.startsAtServerMs ?? serverNow) <= serverNow;
        const elapsed = shouldPlay ? Math.max(0, serverNow - (current.startsAtServerMs ?? serverNow)) : 0;
        const targetMs = Math.min(current.durationMs ?? Number.MAX_SAFE_INTEGER, current.positionMs + elapsed);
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
    }).catch(fail);
    return () => {
      active = false;
      playerReady.current = false;
      window.clearInterval(syncTimer);
      player.current?.destroy();
      player.current = null;
      playbackCommand.current = null;
      lastPlaybackStart.current = null;
      muteCommand.current = null;
    };
  }, [mediaId, remoteId]);

  useEffect(() => {
    const instance = player.current;
    if (!instance || !playerReady.current) return;
    applyMuteState(instance, muted);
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
  }, [clockOffsetMs, durationMs, muted, positionMs, startsAtServerMs, state]);

  return <div className={`cinema-screen-youtube ${isGlobal ? 'is-global' : ''}`} data-testid="cinema-youtube-player" data-media-id={mediaId}>
    <div ref={mount} data-video-id={remoteId} />
  </div>;
}
