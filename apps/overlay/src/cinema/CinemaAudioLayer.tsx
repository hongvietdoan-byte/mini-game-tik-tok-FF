import { useEffect, useRef, useState } from 'react';
import { CINEMA_WAITING_MUSIC_TRACKS } from '@quiz/contracts';
import type { CinemaAudioCommand, CinemaAudioStatus, CinemaAudioPlayback, CinemaWaitingMusicMode, CinemaWaitingMusicTrackId } from '@quiz/contracts';
import type { CinemaStateResponse } from './CinemaStage';
import { cinemaPlaybackPosition, cinemaTrackIndex, cinemaWaitingMusicEligible, isNewCinemaAudioCommand, nextCinemaTrackIndex, previousCinemaTrackIndex } from './cinemaAudioMachine';

const STORAGE_KEY = 'quiz.cinema.audio.lastCommandSeq';
const FADE_TICK_MS = 50;
const FADE_IN_MS = 1_500;
const AUTO_CROSSFADE_MS = 2_000;
const MANUAL_CROSSFADE_MS = 1_000;

type AudioState = CinemaAudioStatus['state'];
type ActionHandlers = {
  onEnded(index: number): void;
  onTimeUpdate(index: number): void;
  onError(index: number): void;
};

function readLastSeq() {
  try {
    const value = Number(window.localStorage.getItem(STORAGE_KEY) ?? 0);
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  } catch { return 0; }
}

function writeLastSeq(seq: number) {
  try { window.localStorage.setItem(STORAGE_KEY, String(seq)); } catch { /* Storage is optional in embedded browser contexts. */ }
}

function serverTime(state: CinemaStateResponse) {
  return Date.now() + (state.serverTimeMs - Date.now());
}

export function CinemaAudioLayer({ state, mcVoiceActive = false }: { state: CinemaStateResponse; mcVoiceActive?: boolean }) {
  const audioSnapshot = state.cinema.audio ?? { seq: 0, command: null, playback: null };
  const audioElements = useRef<Array<HTMLAudioElement | null>>([]);
  const stateRef = useRef(state);
  stateRef.current = state;
  const mcVoiceActiveRef = useRef(mcVoiceActive);
  mcVoiceActiveRef.current = mcVoiceActive;
  const activeIndex = useRef<number | null>(null);
  const pendingIndex = useRef<number | null>(null);
  const initialTrackIndex = cinemaTrackIndex(state.cinema.audio?.playback?.trackId);
  const selectedIndex = useRef(initialTrackIndex < 0 ? 0 : initialTrackIndex);
  const initialized = useRef(false);
  const lastSeq = useRef(readLastSeq());
  const failedTracks = useRef(new Set<number>());
  const warnedTracks = useRef(new Set<number>());
  const operatorPaused = useRef(false);
  const resumeAfterSettings = useRef(false);
  const resumeAfterCinemaState = useRef(false);
  const startAfterCinemaState = useRef<number | null>(null);
  const crossfadeStartedFor = useRef<number | null>(null);
  const transitionId = useRef(0);
  const lastAttemptStateKey = useRef('');
  const fadeTimer = useRef<number | null>(null);
  const crossfadeSourceAudio = useRef<HTMLAudioElement | null>(null);
  const cleanupTimer = useRef<number | null>(null);
  const volumeTimer = useRef<number | null>(null);
  const handlers = useRef<ActionHandlers>({ onEnded: () => undefined, onTimeUpdate: () => undefined, onError: () => undefined });
  const [reportedState, setReportedState] = useState<AudioState>('STOPPED');

  const stopFade = () => {
    transitionId.current += 1;
    if (fadeTimer.current !== null) window.clearInterval(fadeTimer.current);
    fadeTimer.current = null;
    const abandonedSource = crossfadeSourceAudio.current;
    crossfadeSourceAudio.current = null;
    if (abandonedSource) {
      abandonedSource.pause();
      abandonedSource.volume = 0;
    }
  };

  const publish = (next: AudioState) => setReportedState(next);
  const musicVolumeGoal = () => (stateRef.current.cinema.fx.waitingMusicVolumePercent / 100) * (mcVoiceActiveRef.current ? 0.3 : 1);

  const report = async (playback: Omit<CinemaAudioPlayback, 'updatedAtMs'>) => {
    try {
      await fetch('/api/cinema/audio/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(playback),
        keepalive: true,
      });
    } catch { /* The next status heartbeat retries after a transient network error. */ }
  };

  const findAvailable = (start: number, mode: CinemaWaitingMusicMode) => {
    let index = Math.max(0, start);
    for (let count = 0; count < CINEMA_WAITING_MUSIC_TRACKS.length; count += 1) {
      if (!failedTracks.current.has(index)) return index;
      if (mode === 'REPEAT_ONE') index = (index + 1) % CINEMA_WAITING_MUSIC_TRACKS.length;
      else index = (index + 1) % CINEMA_WAITING_MUSIC_TRACKS.length;
    }
    return -1;
  };

  const markFailed = (index: number) => {
    failedTracks.current.add(index);
    const track = CINEMA_WAITING_MUSIC_TRACKS[index];
    if (track && !warnedTracks.current.has(index)) {
      warnedTracks.current.add(index);
      console.warn(`[cinema-audio] unavailable track skipped: ${track.name}`);
    }
    if (activeIndex.current === index) activeIndex.current = null;
    const next = findAvailable((index + 1) % CINEMA_WAITING_MUSIC_TRACKS.length, stateRef.current.cinema.fx.waitingMusicMode);
    if (next < 0) {
      stopFade();
      for (const audio of audioElements.current) audio?.pause();
      publish('UNAVAILABLE');
      return;
    }
    selectedIndex.current = next;
    if (cinemaWaitingMusicEligible({ appMode: stateRef.current.appMode, mediaState: stateRef.current.cinema.media.state, pollState: stateRef.current.cinema.poll.state, lighting: stateRef.current.cinema.lighting })
      && stateRef.current.cinema.fx.waitingMusicEnabled && !operatorPaused.current) {
      void startTrack(next, 0, FADE_IN_MS);
    }
  };

  const startTrack = async (requestedIndex: number, positionMs: number, fadeInMs: number) => {
    lastAttemptStateKey.current = currentStateKey();
    const chosen = findAvailable(requestedIndex, stateRef.current.cinema.fx.waitingMusicMode);
    if (chosen < 0) {
      activeIndex.current = null;
      publish('UNAVAILABLE');
      return;
    }
    const target = audioElements.current[chosen];
    if (!target) return;
    if (pendingIndex.current === chosen && activeIndex.current === null) return;
    const oldIndex = activeIndex.current;
    const oldAudio = oldIndex === null ? null : audioElements.current[oldIndex];
    stopFade();
    const myTransition = transitionId.current;
    const sameAudio = oldIndex === chosen;
    pendingIndex.current = chosen;
    selectedIndex.current = chosen;
    if (!sameAudio) {
      target.pause();
      target.currentTime = Math.max(0, positionMs / 1000);
      target.volume = 0;
      crossfadeStartedFor.current = null;
    }
    try {
      await target.play();
    } catch (error) {
      if (myTransition !== transitionId.current) { if (pendingIndex.current === chosen) pendingIndex.current = null; return; }
      if (pendingIndex.current === chosen) pendingIndex.current = null;
      // A rejected autoplay can be a temporary browser gesture policy. Retry on Cinema state changes.
      if (!target.error) {
        publish('UNAVAILABLE');
        console.info('[cinema-audio] autoplay retry deferred until Cinema state changes');
      } else markFailed(chosen);
      return;
    }
    if (myTransition !== transitionId.current) { target.pause(); if (pendingIndex.current === chosen) pendingIndex.current = null; return; }
    activeIndex.current = chosen;
    pendingIndex.current = null;
    publish('PLAYING');
    if (oldAudio && oldAudio !== target && fadeInMs > 0) {
      const oldVolume = oldAudio.volume;
      const started = Date.now();
      crossfadeSourceAudio.current = oldAudio;
      fadeTimer.current = window.setInterval(() => {
        if (myTransition !== transitionId.current) return;
        const progress = Math.min(1, (Date.now() - started) / fadeInMs);
        target.volume = musicVolumeGoal() * progress;
        oldAudio.volume = oldVolume * (1 - progress);
        if (progress >= 1) {
          window.clearInterval(fadeTimer.current!);
          fadeTimer.current = null;
          oldAudio.pause();
          oldAudio.volume = 0;
          if (crossfadeSourceAudio.current === oldAudio) crossfadeSourceAudio.current = null;
        }
      }, FADE_TICK_MS);
    } else if (fadeInMs > 0) {
      const started = Date.now();
      const initial = sameAudio ? target.volume : 0;
      fadeTimer.current = window.setInterval(() => {
        if (myTransition !== transitionId.current) return;
        const progress = Math.min(1, (Date.now() - started) / fadeInMs);
        const goal = musicVolumeGoal();
        target.volume = initial + (goal - initial) * progress;
        if (progress >= 1) {
          window.clearInterval(fadeTimer.current!);
          fadeTimer.current = null;
        }
      }, FADE_TICK_MS);
    } else target.volume = musicVolumeGoal();
  };

  const fadeOut = (durationMs: number, finalState: AudioState) => {
    const audios = audioElements.current.filter((audio): audio is HTMLAudioElement => Boolean(audio));
    const fadingAudios = audios.filter((audio) => !audio.paused || audio.volume > 0);
    if (fadingAudios.length === 0) { activeIndex.current = null; publish(finalState); return; }
    stopFade();
    const myTransition = transitionId.current;
    const started = Date.now();
    const initialVolumes = fadingAudios.map((audio) => audio.volume);
    const finish = () => {
      if (myTransition !== transitionId.current) return;
      for (const audio of audios) { audio.pause(); audio.volume = 0; }
      activeIndex.current = null;
      pendingIndex.current = null;
      publish(finalState);
      if (fadeTimer.current !== null) window.clearInterval(fadeTimer.current);
      fadeTimer.current = null;
    };
    if (durationMs <= 0) { finish(); return; }
    fadeTimer.current = window.setInterval(() => {
      if (myTransition !== transitionId.current) return;
      const progress = Math.min(1, (Date.now() - started) / durationMs);
      fadingAudios.forEach((audio, index) => { audio.volume = (initialVolumes[index] ?? 0) * (1 - progress); });
      if (progress >= 1) finish();
    }, FADE_TICK_MS);
  };

  const isEligibleNow = () => {
    const current = stateRef.current;
    return cinemaWaitingMusicEligible({ appMode: current.appMode, mediaState: current.cinema.media.state, pollState: current.cinema.poll.state, lighting: current.cinema.lighting });
  };

  const currentStateKey = () => {
    const current = stateRef.current;
    return [current.revision, current.appMode, current.cinema.media.state, current.cinema.poll.state,
      current.cinema.lighting, current.cinema.fx.waitingMusicEnabled, current.cinema.fx.waitingMusicMode,
      current.cinema.fx.waitingMusicVolumePercent, current.cinema.audio?.seq ?? 0].join(':');
  };

  const applyCommand = (command: CinemaAudioCommand) => {
    const current = stateRef.current;
    const mode = current.cinema.fx.waitingMusicMode;
    const playback = current.cinema.audio?.playback ?? null;
    const playbackIndex = cinemaTrackIndex(playback?.trackId);
    const currentIndex = activeIndex.current ?? (playbackIndex >= 0 ? playbackIndex : selectedIndex.current);
    const wasPlaying = (reportedState === 'PLAYING' && activeIndex.current !== null)
      || (activeIndex.current === null && playback?.state === 'PLAYING');
    if (command.type === 'PAUSE') {
      operatorPaused.current = true;
      stopFade();
      if (activeIndex.current === null && playback?.trackId) {
        const index = playbackIndex < 0 ? selectedIndex.current : playbackIndex;
        const element = audioElements.current[index];
        if (element) element.currentTime = cinemaPlaybackPosition(playback, serverTime(current)) / 1000;
        selectedIndex.current = index;
      }
      for (const audio of audioElements.current) if (audio && !audio.paused) audio.pause();
      activeIndex.current = null;
      publish('PAUSED');
      return;
    }
    if (command.type === 'RESUME') {
      operatorPaused.current = false;
      if (isEligibleNow() && current.cinema.fx.waitingMusicEnabled) {
        const index = playbackIndex < 0 ? selectedIndex.current : playbackIndex;
        selectedIndex.current = index;
        const audio = audioElements.current[index];
        void startTrack(index, audio ? Math.max(audio.currentTime * 1000, cinemaPlaybackPosition(playback, serverTime(current))) : 0, audio?.currentTime ? 0 : FADE_IN_MS);
      }
      return;
    }
    let next = currentIndex;
    if (command.type === 'SELECT') next = Math.max(0, cinemaTrackIndex(command.trackId as CinemaWaitingMusicTrackId));
    if (command.type === 'PREVIOUS') next = previousCinemaTrackIndex(currentIndex);
    if (command.type === 'NEXT') next = (currentIndex + 1) % CINEMA_WAITING_MUSIC_TRACKS.length;
    selectedIndex.current = next;
    if (!operatorPaused.current && wasPlaying && isEligibleNow() && current.cinema.fx.waitingMusicEnabled) void startTrack(next, 0, MANUAL_CROSSFADE_MS);
  };

  handlers.current = {
    onEnded(index) {
      if (activeIndex.current !== index || !isEligibleNow() || !stateRef.current.cinema.fx.waitingMusicEnabled || operatorPaused.current) return;
      const mode = stateRef.current.cinema.fx.waitingMusicMode;
      const next = nextCinemaTrackIndex(index, mode);
      if (next === index) {
        const audio = audioElements.current[index];
        if (audio) { audio.currentTime = 0; void audio.play().catch(() => publish('UNAVAILABLE')); }
        return;
      }
      void startTrack(next, 0, AUTO_CROSSFADE_MS);
    },
    onTimeUpdate(index) {
      if (activeIndex.current !== index || operatorPaused.current || crossfadeStartedFor.current === index) return;
      const audio = audioElements.current[index];
      if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
      const next = nextCinemaTrackIndex(index, stateRef.current.cinema.fx.waitingMusicMode);
      if (next === index || audio.duration - audio.currentTime > AUTO_CROSSFADE_MS / 1000) return;
      crossfadeStartedFor.current = index;
      void startTrack(next, 0, AUTO_CROSSFADE_MS);
    },
    onError(index) { markFailed(index); },
  };

  useEffect(() => {
    if (cleanupTimer.current !== null) window.clearTimeout(cleanupTimer.current);
    const elements = audioElements.current;
    elements.forEach((audio, index) => {
      if (!audio) return;
      audio.preload = 'metadata';
      audio.volume = 0;
      audio.onended = () => handlers.current.onEnded(index);
      audio.ontimeupdate = () => handlers.current.onTimeUpdate(index);
      audio.onerror = () => handlers.current.onError(index);
      audio.load();
    });
    return () => {
      // StrictMode's immediate remount cancels this cleanup; a real page exit silences the source.
      cleanupTimer.current = window.setTimeout(() => {
        stopFade();
        if (volumeTimer.current !== null) window.clearInterval(volumeTimer.current);
        volumeTimer.current = null;
        for (const element of audioElements.current) { if (element) { element.pause(); element.volume = 0; } }
      }, 0);
    };
  }, []);

  useEffect(() => {
    if (!initialized.current) return;
    const command = audioSnapshot.command;
    if (!command || !isNewCinemaAudioCommand(command.seq, lastSeq.current)) return;
    lastSeq.current = command.seq;
    writeLastSeq(command.seq);
    applyCommand(command);
  }, [audioSnapshot.seq]);

  useEffect(() => {
    const current = stateRef.current;
    const eligible = isEligibleNow();
    const enabled = current.cinema.fx.waitingMusicEnabled;
    if (!initialized.current) {
      initialized.current = true;
      const command = audioSnapshot.command;
      if (command && isNewCinemaAudioCommand(command.seq, lastSeq.current)) {
        lastSeq.current = command.seq;
        writeLastSeq(command.seq);
        applyCommand(command);
        return;
      }
    }
    if (!eligible) {
      if (reportedState === 'PLAYING' && activeIndex.current !== null && !resumeAfterCinemaState.current) {
        const index = activeIndex.current;
        startAfterCinemaState.current = (index + 1) % CINEMA_WAITING_MUSIC_TRACKS.length;
        resumeAfterCinemaState.current = true;
        const instant = current.cinema.media.state === 'PAUSED' || current.cinema.media.state === 'LOADING';
        fadeOut(instant ? 0 : 1_000, 'STOPPED');
      }
      return;
    }
    if (reportedState === 'UNAVAILABLE' && lastAttemptStateKey.current === currentStateKey()) return;
    if (!enabled) {
      if (reportedState === 'PLAYING') {
        resumeAfterSettings.current = true;
        fadeOut(300, 'STOPPED');
      }
      return;
    }
    if (operatorPaused.current || reportedState === 'PLAYING') return;
    if (resumeAfterSettings.current) {
      resumeAfterSettings.current = false;
      const audio = audioElements.current[selectedIndex.current];
      void startTrack(selectedIndex.current, audio ? audio.currentTime * 1000 : 0, audio?.currentTime ? 300 : FADE_IN_MS);
      return;
    }
    if (resumeAfterCinemaState.current) {
      const next = startAfterCinemaState.current ?? 0;
      resumeAfterCinemaState.current = false;
      startAfterCinemaState.current = null;
      selectedIndex.current = next;
      void startTrack(next, 0, FADE_IN_MS);
      return;
    }
    if (reportedState === 'PAUSED') return;
    const playback = current.cinema.audio?.playback ?? null;
    if (playback?.state === 'PAUSED') {
      const index = cinemaTrackIndex(playback.trackId);
      selectedIndex.current = index < 0 ? 0 : index;
      const audio = audioElements.current[selectedIndex.current];
      if (audio) audio.currentTime = cinemaPlaybackPosition(playback, serverTime(current)) / 1000;
      operatorPaused.current = true;
      publish('PAUSED');
      return;
    }
    if (playback?.state === 'PLAYING') {
      const index = cinemaTrackIndex(playback.trackId);
      selectedIndex.current = index < 0 ? 0 : index;
      void startTrack(selectedIndex.current, cinemaPlaybackPosition(playback, serverTime(current)), FADE_IN_MS);
      return;
    }
    if (playback?.state === 'STOPPED' && playback.trackId) {
      const oldIndex = cinemaTrackIndex(playback.trackId);
      selectedIndex.current = nextCinemaTrackIndex(oldIndex < 0 ? 0 : oldIndex, current.cinema.fx.waitingMusicMode);
    }
    void startTrack(selectedIndex.current, 0, FADE_IN_MS);
  }, [reportedState, state.appMode, state.cinema.fx.waitingMusicEnabled, state.cinema.fx.waitingMusicMode, state.cinema.fx.waitingMusicVolumePercent, state.cinema.lighting, state.cinema.media.state, state.cinema.poll.state, state.revision, audioSnapshot.seq]);

  useEffect(() => {
    const index = activeIndex.current;
    const audio = index === null ? null : audioElements.current[index];
    if (!audio || reportedState !== 'PLAYING' || fadeTimer.current !== null) return;
    if (volumeTimer.current !== null) window.clearInterval(volumeTimer.current);
    const initial = audio.volume;
    const goal = musicVolumeGoal();
    const started = Date.now();
    const durationMs = mcVoiceActive ? 80 : 450;
    volumeTimer.current = window.setInterval(() => {
      const progress = Math.min(1, (Date.now() - started) / durationMs);
      audio.volume = initial + (musicVolumeGoal() - initial) * progress;
      if (progress >= 1) {
        if (volumeTimer.current !== null) window.clearInterval(volumeTimer.current);
        volumeTimer.current = null;
      }
    }, 25);
    return () => {
      if (volumeTimer.current !== null) window.clearInterval(volumeTimer.current);
      volumeTimer.current = null;
    };
  }, [mcVoiceActive, reportedState, state.cinema.fx.waitingMusicVolumePercent]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const index = activeIndex.current ?? selectedIndex.current;
      const audio = audioElements.current[index];
      const trackId = CINEMA_WAITING_MUSIC_TRACKS[index]?.id ?? null;
      const playback: Omit<CinemaAudioPlayback, 'updatedAtMs'> = {
        state: reportedState,
        trackId,
        positionMs: Math.max(0, Math.round((audio?.currentTime ?? 0) * 1000)),
        durationMs: audio && Number.isFinite(audio.duration) ? Math.max(0, Math.round(audio.duration * 1000)) : null,
      };
      void report(playback);
    }, 500);
    return () => window.clearInterval(timer);
  }, [reportedState]);

  return <>
    {CINEMA_WAITING_MUSIC_TRACKS.map((track, index) => <audio key={track.id} ref={(element) => { audioElements.current[index] = element; }} src={track.assetUrl} preload="metadata" aria-hidden="true" />)}
    <output hidden data-testid="cinema-audio-runtime" data-audio-state={reportedState} data-track-id={CINEMA_WAITING_MUSIC_TRACKS[activeIndex.current ?? selectedIndex.current]?.id ?? ''} data-command-seq={lastSeq.current} />
  </>;
}
