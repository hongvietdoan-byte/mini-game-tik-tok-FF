import { memo, useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { PublicSnapshot } from '@quiz/contracts';
import { AudioCueTracker, parseAudioMix, type AudioCue, type VisualCue } from '../audio/audio-cues';
import { OverlayAudioEngine, type AudioEngineState } from '../audio/audio-engine';
import { McVoiceCountdownScheduler, McVoiceCueScheduler } from '../audio/mc-voice';
import type { OverlayRole } from '../overlayRole';
import { useTheme } from '../theme';

const MIX = parseAudioMix(location.search);
const FX_LOW = new URLSearchParams(location.search).get('fx') === 'low';

function useReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return reduced;
}

export const AudioFxLayer = memo(function AudioFxLayer({ snapshot, remainingMs, clockOffsetMs, role, voiceOnly = false, onAudioStateChange, onMcVoiceActivityChange }: { snapshot: PublicSnapshot; remainingMs: number; clockOffsetMs: number; role: OverlayRole; voiceOnly?: boolean; onAudioStateChange?: (state: AudioEngineState) => void; onMcVoiceActivityChange?: (active: boolean) => void }) {
  const theme = useTheme();
  const tracker = useRef(new AudioCueTracker());
  const voiceScheduler = useRef(new McVoiceCueScheduler());
  const countdownScheduler = useRef(new McVoiceCountdownScheduler());
  const engine = useRef<OverlayAudioEngine | null>(null);
  const cleanupTimer = useRef<number | null>(null);
  const lastResumePhase = useRef<string | null>(null);
  const reducedMotion = useReducedMotion();
  const [audioState, setAudioState] = useState<AudioEngineState>('disabled');
  const [cues, setCues] = useState<AudioCue[]>([]);
  const [visualCue, setVisualCue] = useState<VisualCue | null>(null);
  const [visualVersion, setVisualVersion] = useState(0);
  const second = Math.max(0, Math.ceil(remainingMs / 1_000));
  const publishAudioState = useCallback((state: AudioEngineState) => {
    setAudioState(state);
    onAudioStateChange?.(state);
  }, [onAudioStateChange]);
  const publishMcVoiceActivity = useCallback((active: boolean) => onMcVoiceActivityChange?.(active), [onMcVoiceActivityChange]);

  useEffect(() => {
    if (!voiceOnly) publishMcVoiceActivity(false);
    return () => publishMcVoiceActivity(false);
  }, [publishMcVoiceActivity, voiceOnly]);

  useEffect(() => {
    if (role !== 'program') {
      publishAudioState('disabled');
      return;
    }
    if (cleanupTimer.current !== null) window.clearTimeout(cleanupTimer.current);
    const instance = engine.current ?? new OverlayAudioEngine(MIX, publishAudioState, theme.assets);
    engine.current = instance;
    return () => {
      cleanupTimer.current = window.setTimeout(() => {
        instance.destroy();
        if (engine.current === instance) engine.current = null;
        cleanupTimer.current = null;
      }, 0);
    };
  }, [publishAudioState, role]);

  useEffect(() => {
    engine.current?.setThemeAssets(theme.assets);
  }, [theme]);

  useEffect(() => {
    const audio = engine.current;
    const schedule = role === 'program' && !voiceOnly ? snapshot.mcVoiceCountdownSchedule : null;
    const plan = countdownScheduler.current.consume(schedule, role === 'program' ? snapshot.state : 'PREVIEW', Date.now() + clockOffsetMs);
    if (!plan) return;
    for (const dropped of plan.dropped) {
      const lateness = dropped.timerLatenessMs === undefined ? '' : ` timer_lateness_ms=${dropped.timerLatenessMs}`;
      console.info(`[mc-voice] countdown skipped reason=${dropped.reason}${lateness}`);
    }
    if (plan.cancelCurrent) audio?.stopMcVoice();
    if (plan.cues.length)
      void audio?.playMcVoiceSchedule(plan.cues, clockOffsetMs, (dropped) => {
        const lateness = dropped.timerLatenessMs === undefined ? '' : ` timer_lateness_ms=${dropped.timerLatenessMs}`;
        console.info(`[mc-voice] countdown skipped reason=${dropped.reason}${lateness}`);
      });
  }, [clockOffsetMs, role, snapshot.mcVoiceCountdownSchedule, snapshot.state, voiceOnly]);

  useEffect(() => {
    // READING giành ưu tiên âm thanh: cắt cue phụ đang phát trước khi xử lý cue QUESTION.
    if (!voiceOnly && role === 'program' && snapshot.state === 'READING') engine.current?.stopMcVoice();
  }, [role, snapshot.state, voiceOnly]);

  useEffect(() => {
    if (role !== 'program') return;
    const plan = voiceScheduler.current.consume(snapshot.mcVoiceCue, Date.now() + clockOffsetMs);
    if (!plan) return;
    if (voiceOnly && plan.cue.eventType !== 'OPERATOR_CHAT') return;
    const audio = engine.current;
    const countdownHasNotReachedItsPlaybackTime = plan.cue.eventType === 'COUNTDOWN' &&
      plan.cue.startsAtServerMs > Date.now() + clockOffsetMs;
    // A countdown snapshot arrives early so WebAudio can queue its exact start. Let the current
    // word run until that time; the audio engine schedules its stop at the same playback boundary.
    if (!voiceOnly && !countdownHasNotReachedItsPlaybackTime && plan.cue.eventType !== 'SPAM_REMINDER') audio?.stopMcVoice();
    if (plan.remainingMs <= 0) return;
    void audio?.playMcVoice(plan.cue, clockOffsetMs, {
      preserveScheduledCountdown: plan.cue.eventType === 'SPAM_REMINDER',
      ...(voiceOnly ? { onPlaybackActivity: publishMcVoiceActivity } : {}),
    });
  }, [clockOffsetMs, publishMcVoiceActivity, role, snapshot.mcVoiceCue, voiceOnly]);

  useEffect(() => {
    const audio = engine.current;
    const phase = [
      snapshot.scene,
      snapshot.state,
      snapshot.stateVersion,
      snapshot.question?.questionInstanceId ?? '',
      snapshot.round?.roundNumber ?? '',
    ].join(':');
    const decision = tracker.current.consume(snapshot, second * 1_000);
    if (voiceOnly) {
      audio?.stopBgm();
      audio?.stopVictoryMusic();
      return;
    }
    audio?.syncBgm(snapshot);
    audio?.syncVictoryMusic(snapshot, decision.cues.includes('victory'));
    if (phase !== lastResumePhase.current) {
      lastResumePhase.current = phase;
      void audio?.unlock();
    }
    if (decision.cues.length) {
      for (const cue of decision.cues) {
        if (cue !== 'victory') void audio?.play(cue, second);
      }
      setCues((previous) => [...previous, ...decision.cues].slice(-32));
    }
    if (decision.visualCue) {
      setVisualCue(decision.visualCue);
      setVisualVersion((previous) => previous + 1);
    }
  }, [
    second,
    snapshot,
    snapshot.scene,
    snapshot.state,
    snapshot.stateVersion,
    snapshot.question?.questionInstanceId,
    snapshot.round?.roundNumber,
    voiceOnly,
  ]);

  const particleCount = voiceOnly || reducedMotion ? 0 : FX_LOW ? 4 : 16;
  const confettiCount = !voiceOnly && snapshot.scene === 'VICTORY' && !reducedMotion && !FX_LOW ? 20 : 0;

  return <>
    {!voiceOnly && <div
      className={`overlay-fx-layer ${FX_LOW ? 'is-low' : ''} ${reducedMotion ? 'is-reduced-motion' : ''}`}
      data-testid="overlay-fx"
      data-scene={snapshot.scene}
      data-visual-cue={visualCue ?? ''}
      aria-hidden="true"
    >
      <div key={visualVersion} className={`overlay-fx-flash ${visualCue ? `is-${visualCue}` : ''}`} />
      <svg key={`bolt-${visualVersion}`} className="overlay-fx-bolt" viewBox="0 0 100 100" aria-hidden="true">
        <defs><linearGradient id="overlay-bolt-gradient" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#ffffff" /><stop offset="44%" stopColor="#8be7ff" /><stop offset="100%" stopColor="#c19aff" /></linearGradient></defs>
        <path d="M62 0 28 43h24L16 100l16-45H10L42 0z" fill="url(#overlay-bolt-gradient)" />
      </svg>
      <div className="overlay-fx-victory-beam" />
      {Array.from({ length: particleCount }, (_, index) => {
        const style = {
          '--particle-x': `${(index * 67 + 9) % 100}%`,
          '--particle-duration': `${9 + (index % 7) * 1.8}s`,
          '--particle-delay': `${-((index * 3) % 13)}s`,
        } as CSSProperties;
        return <i key={`particle-${index}`} className="overlay-fx-particle" style={style} />;
      })}
      {Array.from({ length: confettiCount }, (_, index) => {
        const style = {
          '--confetti-x': `${(index * 47 + 4) % 100}%`,
          '--confetti-delay': `${-((index * 11) % 9)}s`,
          '--confetti-duration': `${5 + (index % 5)}s`,
          '--confetti-hue': `${(index * 61) % 360}deg`,
        } as CSSProperties;
        return <i key={`confetti-${index}`} className="overlay-fx-confetti" style={style} />;
      })}
    </div>}
    <output
      hidden
      data-testid="overlay-audio-runtime"
      data-audio-state={audioState}
      data-voice-only={voiceOnly}
      data-phase={snapshot.state}
      data-cue-count={cues.length}
      data-cues={cues.join(',')}
      data-sfx={MIX.sfx}
      data-bgm={MIX.bgm}
      data-volume={MIX.volume}
    />
  </>;
}, (previous, next) => previous.snapshot === next.snapshot && previous.onAudioStateChange === next.onAudioStateChange && previous.onMcVoiceActivityChange === next.onMcVoiceActivityChange && previous.role === next.role && previous.voiceOnly === next.voiceOnly && previous.clockOffsetMs === next.clockOffsetMs && Math.ceil(previous.remainingMs / 1_000) === Math.ceil(next.remainingMs / 1_000));
