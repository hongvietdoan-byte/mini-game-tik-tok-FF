import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type AnimationEvent as ReactAnimationEvent, type CSSProperties, type RefObject } from 'react';
import { CinemaMediaBeatsResponseSchema, DEFAULT_CINEMA_HYPE_LED, type CinemaHypeLedSettings, type CinemaMediaBeatsResponse, type CinemaSnapshot, type CinemaStatePushPayload, type CinemaStateView } from '@quiz/contracts';
import { resolveHouseLights } from '@quiz/cinema-core';
import { useTheme } from '../theme';
import {
  cinemaAudienceLayout,
  measuredCinemaNameplateText,
  renderCinemaChair,
  cinemaDanceClip,
  renderCinemaChibi,
  type CinemaAudiencePosition,
  type RenderedCinemaChibi,
} from './cinemaAudience';
import { cinemaHypeStickGeometry } from './cinemaHypeStickGeometry';
import { calculateCinemaResult, compactCinemaPollOptions, CINEMA_COPY, normalizeCinemaText } from './cinemaText';
import { shouldPlayCinemaBackgroundVideo } from './cinemaBackground';
import { fetchWithTimeout } from './cinemaReadTimeout';
import {
  CINEMA_DRIVE_STABLE_WINDOW_MS, CinemaDriveRetryPolicy, isCinemaAbortError,
  shouldHandleDeferredCinemaDriveError, shouldIgnoreCinemaDriveError, shouldMarkCinemaDriveStable,
  shouldStartCinemaDriveStableWindow,
} from './cinemaDriveRetry';
import { cinemaPollTimerText } from './cinemaPollTimer';
import { CinemaFxLayer } from './CinemaFxLayer';
import { CinemaMc } from './CinemaMc';
import { CinemaYoutubePlayer } from './CinemaYoutubePlayer';
import { CINEMA_SCREEN_MEDIA_CSS } from './cinemaMediaBox';
import { CinemaPushRevisionGate, shouldAcceptCinemaHttpPoll } from './cinemaRevision';
import {
  cinemaMcVolumeMultiplier, cinemaPlaybackPositionMs, CINEMA_PAUSE_HIDDEN_MEDIA,
  resolveCinemaViewState, shouldPlayCinemaMedia, shouldRenderCinemaResult, shouldUseCinemaResultPreview,
  type CinemaScreenViewState,
} from './cinemaViewState';
import { cinemaEnterDelays } from './cinemaEnter';
import { cinemaHypeHintText, resolveCinemaHypeBarView, resolveCinemaHypeMotion, resolvePersonHype, type CinemaHypeState, type CinemaPersonHype } from './cinemaHype';
import {
  cinemaLedMusicSectionAt, cinemaLedMusicSectionFactor, cinemaLedMusicTimeline, cinemaLedSettingsForPlayback,
  isLegacyCinemaLedSettings, ledFrame, ledStickFrame, nextCinemaLedBoundary,
} from './ledShow';
import './cinema.css';

declare global {
  interface Window {
    __cinemaMusicDebugLog?: (line: string) => void;
  }
}

function emitCinemaMusicDebug(line: string) {
  try { window.__cinemaMusicDebugLog?.(line); } catch { /* Diagnostics must never affect playback. */ }
}

export type CinemaStateResponse = Omit<CinemaStateView, 'cinema'> & {
  cinema: Omit<CinemaStateView['cinema'], 'hype'> & { hype?: CinemaHypeState };
  revision: number;
  serverTimeMs: number;
};

export function useCinemaState(enabled: boolean, pushed: CinemaStatePushPayload | null, socketConnected: boolean, forceHttpPoll = false) {
  const [state, setState] = useState<CinemaStateResponse | null>(null);
  const [snapshotSource, setSnapshotSource] = useState<'UNKNOWN' | 'GET' | 'WS'>('UNKNOWN');
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const revisionGate = useRef(new CinemaPushRevisionGate());
  useEffect(() => {
    if (!enabled) {
      revisionGate.current.reset();
      setState(null);
      setSnapshotSource('UNKNOWN');
      return;
    }
    const reconnected = revisionGate.current.updateSocketConnection(socketConnected);
    let active = true;
    let refreshing = false;
    let pollTimer = 0;
    let fallbackTimer = 0;
    if (pushed && !reconnected) {
      const next = { ...pushed.state, revision: pushed.revision, serverTimeMs: pushed.serverTimeMs };
      if (revisionGate.current.acceptPush(next.revision)) {
        setState(next);
        setSnapshotSource('WS');
        setClockOffsetMs(next.serverTimeMs - Date.now());
      }
    }
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const { response, body: next } = await fetchWithTimeout('/api/cinema/state', { cache: 'no-store' }, 3_000, async (current) => {
          if (!current.ok) return null;
          return await current.json() as CinemaStateResponse;
        });
        if (!response.ok || !next) return;
        if (!next || !['QUIZ', 'CINEMA'].includes(next.appMode) || !Number.isFinite(next.serverTimeMs)
          || !next.cinema || !next.cinema.media) return;
        if (shouldAcceptCinemaHttpPoll(active, next.revision)) {
          setState(next);
          setSnapshotSource('GET');
          setClockOffsetMs(next.serverTimeMs - Date.now());
        }
      } catch { /* Overlay giữ trạng thái gần nhất khi API tạm mất kết nối. */ }
      finally { refreshing = false; }
    };
    const startPolling = () => {
      if (!active || pollTimer) return;
      void refresh();
      pollTimer = window.setInterval(() => void refresh(), 500);
    };
    if (!pushed || forceHttpPoll || reconnected) startPolling();
    else if (!socketConnected) fallbackTimer = window.setTimeout(startPolling, 2_000);
    return () => {
      active = false;
      window.clearInterval(pollTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [enabled, forceHttpPoll, pushed, socketConnected]);
  return { state, clockOffsetMs, snapshotSource };
}

const CINEMA_LOGO_ASSET = '/assets/cinema-ffa/logo-ffa-tach-nen.png';
const CINEMA_A01_ASSET = '/assets/cinema-ffa/v2-seated50/background/master-hall-fit-2160.png';
const CINEMA_SILK_ASSET = '/assets/cinema-ffa/v2-seated50/fx/silk-bottom-clean.png';
const CINEMA_FRAME_SWEEP_MASK_ASSET = '/assets/cinema-ffa/v2-seated50/background/light-frame-sweep-mask.png';
const CINEMA_SILK_SWEEP_MASK_ASSET = '/assets/cinema-ffa/v2-seated50/fx/silk-bottom-sweep-mask.png';
const CINEMA_HALL_LIGHT_ASSETS = [
  ['frame', '/assets/cinema-ffa/v2-seated50/background/light-frame.png'],
  ['top-left', '/assets/cinema-ffa/v2-seated50/background/light-top-left.png'],
  ['top-right', '/assets/cinema-ffa/v2-seated50/background/light-top-right.png'],
  ['floor', '/assets/cinema-ffa/v2-seated50/background/light-floor.png'],
] as const;
const CINEMA_SILK_LIGHT_ASSETS = [
  ['left', '/assets/cinema-ffa/v2-seated50/fx/silk-bottom-light-left.png'],
  ['right', '/assets/cinema-ffa/v2-seated50/fx/silk-bottom-light-right.png'],
] as const;

function CinemaTheaterBackground({ imageUrl }: {
  imageUrl: string | undefined;
}) {
  return <div className="cinema-theater-background" data-layer="0" data-testid="cinema-background" style={{ backgroundImage: imageUrl ? `url(${imageUrl})` : undefined }} />;
}

function CinemaIdleBackgroundVideo({ mediaId, mediaState, pollState, compactPoll = false }: {
  mediaId: string | null;
  mediaState: CinemaSnapshot['media']['state'];
  pollState: CinemaSnapshot['poll']['state'];
  compactPoll?: boolean;
}) {
  const [failedMediaId, setFailedMediaId] = useState<string | null>(null);
  useEffect(() => setFailedMediaId(null), [mediaId]);
  const playBackground = Boolean(mediaId && mediaId !== failedMediaId && shouldPlayCinemaBackgroundVideo(mediaState, pollState, compactPoll));
  return playBackground && mediaId ? <video key={mediaId} className="cinema-idle-background-video" data-layer="1" data-testid="cinema-background-video"
      src={`/cinema/media/${encodeURIComponent(mediaId)}`} autoPlay loop muted playsInline preload="metadata" aria-hidden="true"
      onError={() => setFailedMediaId(mediaId)} /> : null;
}

function CinemaSilk() {
  return <div className="cinema-silk" data-layer="8" data-testid="cinema-silk" aria-hidden="true">
    <img src={CINEMA_SILK_ASSET} alt="" data-testid="cinema-silk-image" />
  </div>;
}

function CinemaHallLightBoosts() {
  return <div className="cinema-hall-light-boosts" data-layer="1" data-testid="cinema-hall-light-boosts" aria-hidden="true">
    {CINEMA_HALL_LIGHT_ASSETS.map(([group, src]) => <img key={group} className={`cinema-light-boost cinema-light-boost--${group}`}
      data-testid="cinema-light-boost" data-light-group={group} src={src} alt="" />)}
    <i className="cinema-light-sweep cinema-light-sweep--frame" data-testid="cinema-light-sweep" data-light-group="frame"
      style={{ '--light-sweep-mask': `url("${CINEMA_FRAME_SWEEP_MASK_ASSET}")` } as CSSProperties} />
  </div>;
}

function CinemaSilkLightBoosts() {
  return <div className="cinema-silk-light-boosts" data-layer="4" data-testid="cinema-silk-light-boosts" aria-hidden="true">
    {CINEMA_SILK_LIGHT_ASSETS.map(([side, src]) => <img key={side} className={`cinema-light-boost cinema-light-boost--silk-${side}`}
      data-testid="cinema-light-boost" data-light-group={`silk-${side}`} src={src} alt="" />)}
    <i className="cinema-light-sweep cinema-light-sweep--silk" data-testid="cinema-light-sweep" data-light-group="silk"
      style={{ '--light-sweep-mask': `url("${CINEMA_SILK_SWEEP_MASK_ASSET}")` } as CSSProperties} />
  </div>;
}

type CinemaViewState = CinemaScreenViewState;

function CinemaMeasuredQuestion({ text, className, testId, width, fontSize, minFontSize = fontSize }: {
  text: string;
  className: string;
  testId: string;
  width: number;
  fontSize: number;
  minFontSize?: number;
}) {
  const element = useRef<HTMLSpanElement>(null);
  const [fit, setFit] = useState({ fontSize, overflow: false });
  useLayoutEffect(() => {
    const node = element.current;
    if (!node) return;
    let active = true;
    const measure = () => {
      if (!active || !node.isConnected) return;
      const context = document.createElement('canvas').getContext('2d');
      if (!context) return;
      const style = getComputedStyle(node);
      const letterSpacing = Number.parseFloat(style.letterSpacing) || 0;
      const spacingCount = Math.max(0, Array.from(text).length - 1);
      let nextSize = fontSize;
      let measuredWidth = Number.POSITIVE_INFINITY;
      while (nextSize >= minFontSize) {
        context.font = `${style.fontStyle} ${style.fontWeight} ${nextSize}px ${style.fontFamily}`;
        measuredWidth = context.measureText(text).width + letterSpacing * spacingCount;
        if (measuredWidth <= width || nextSize === minFontSize) break;
        nextSize -= 1;
      }
      const overflow = measuredWidth > width;
      setFit((current) => current.fontSize === nextSize && current.overflow === overflow
        ? current : { fontSize: nextSize, overflow });
    };
    const observer = new ResizeObserver(() => { void document.fonts.ready.then(measure); });
    observer.observe(node);
    void document.fonts.ready.then(measure);
    return () => { active = false; observer.disconnect(); };
  }, [fontSize, minFontSize, text, width]);
  return <span ref={element} className={className} data-testid={testId}
    style={{ width, fontSize: fit.fontSize, textOverflow: fit.overflow ? 'ellipsis' : 'clip' }}>{text}</span>;
}

function CinemaFloor() {
  return <div className="cinema-floor" data-layer="6" data-testid="cinema-floor" aria-hidden="true" />;
}

function CinemaFloorLine() {
  return <i className="cinema-floor-line" data-testid="cinema-floor-line" aria-hidden="true" />;
}

function SeatChair({ item, reflection = false }: { item: CinemaAudiencePosition; reflection?: boolean }) {
  const [image, setImage] = useState<string | null>(null);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let active = true;
    // Giữ ảnh ghế cũ tới khi có ảnh mới; xoá trước sẽ làm cả rạp chớp mỗi lần đổi số tim.
    void renderCinemaChair(item).then((next) => {
      if (!active) return;
      setImage(next);
      setSettled(true);
    });
    return () => { active = false; };
  }, [item.chairWidth, item.chairHeight, item.depth]);
  return <div className="cinema-seat" data-testid={reflection ? undefined : 'cinema-seat'} data-seat-id={reflection ? undefined : item.seat.seatId}
    data-row={reflection ? undefined : item.seat.row} data-column={reflection ? undefined : item.seat.column}
    style={{ left: `${item.chairLeft}px`, top: `${item.chairTop}px`, width: `${item.chairWidth}px`, height: `${item.chairHeight}px`, '--cinema-depth': item.depth } as CSSProperties}>
    {image ? <img src={image} alt="" aria-hidden="true" /> : settled && <i className="cinema-seat-fallback" data-testid={reflection ? undefined : 'cinema-seat-fallback'} aria-hidden="true" />}
  </div>;
}

function cinemaPersonKey(item: CinemaAudiencePosition) {
  return `${item.playerId ?? `seat-${item.seat.seatId}`}::${item.seat.seatId}`;
}

type CinemaPersonRenderState = {
  signature: string;
  rendered: RenderedCinemaChibi | null;
  settled: boolean;
  entered: boolean;
};

function cinemaPersonRenderSignature(item: CinemaAudiencePosition) {
  return [item.seat.seatId, item.playerId, item.spriteSrc, item.chairHeight, item.chairWidth,
    item.depth, item.headTop, item.headWidth, item.seat.footY, item.seat.scale, item.seat.x].join('|');
}

function cinemaDanceStartTime(clockOffsetMs: number, delayMs: number) {
  const serverNowMs = Date.now() + clockOffsetMs;
  const timelineNow = Number(document.timeline.currentTime ?? performance.now());
  const phaseMs = ((serverNowMs % 950) + 950) % 950;
  return timelineNow - phaseMs + delayMs;
}

type PersonDanceAnimations = { frame: HTMLElement; nameplate: HTMLElement | null; hop: Animation; tilt: Animation; nameHop: Animation | null; startTime: number; closing: boolean };

function personHopFrames(hop: number) {
  return [
    { translate: '0px 0px', scale: '1 1', offset: 0, easing: 'cubic-bezier(.39,.575,.565,1)' },
    { translate: `0px -${hop}px`, scale: '1 1.05', offset: 0.5, easing: 'cubic-bezier(.47,0,.745,.715)' },
    { translate: '0px 0px', scale: '1 1', offset: 1 },
  ];
}

function personTiltFrames() {
  return [
    { rotate: '0deg', offset: 0, easing: 'cubic-bezier(.39,.575,.565,1)' },
    { rotate: '7deg', offset: 0.25, easing: 'cubic-bezier(.47,0,.745,.715)' },
    { rotate: '0deg', offset: 0.5, easing: 'cubic-bezier(.39,.575,.565,1)' },
    { rotate: '-7deg', offset: 0.75, easing: 'cubic-bezier(.47,0,.745,.715)' },
    { rotate: '0deg', offset: 1 },
  ];
}

function updatePersonHopFrames(animation: Animation | null, hop: number) {
  const effect = animation?.effect;
  if (effect instanceof KeyframeEffect) effect.setKeyframes(personHopFrames(hop));
}

function setDanceIterations(animation: Animation | null, iterations: number) {
  animation?.effect?.updateTiming({ iterations, fill: 'both' });
}

function cancelPersonDance(entry: PersonDanceAnimations | null) {
  if (!entry) return;
  entry.hop.cancel();
  entry.tilt.cancel();
  entry.nameHop?.cancel();
}

const HypePerson = memo(function HypePerson({ item, person, renderState, onPersonEntered, danceStartTime, motionEnabled, stageRef }: {
  item: CinemaAudiencePosition;
  person: CinemaPersonHype;
  renderState: CinemaPersonRenderState | undefined;
  onPersonEntered: (personKey: string, signature: string) => void;
  danceStartTime: number;
  motionEnabled: boolean;
  stageRef: RefObject<HTMLDivElement | null>;
}) {
  const rendered = renderState?.rendered ?? null;
  const settled = renderState?.settled ?? false;
  const entered = renderState?.entered ?? false;
  const [danceClipActive, setDanceClipActive] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const danceRef = useRef<PersonDanceAnimations | null>(null);
  const desiredRef = useRef({ dance: person.dance, motionEnabled, startTime: danceStartTime });
  const reconcileRef = useRef<(() => void) | null>(null);
  desiredRef.current = { dance: person.dance, motionEnabled, startTime: danceStartTime };

  const personKey = cinemaPersonKey(item);
  const geometry = cinemaHypeStickGeometry(item, rendered);
  const hopHeight = geometry.hopHeight;
  const hop = Math.max(1, hopHeight * 0.13);
  useLayoutEffect(() => {
    const reconcile = () => {
      const frame = frameRef.current;
      const desired = desiredRef.current;
      let existing = danceRef.current;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!desired.motionEnabled || reduced) {
        cancelPersonDance(existing);
        danceRef.current = null;
        setDanceClipActive(false);
        return;
      }
      const stage = stageRef.current;
      const nameplate = stage ? [...stage.querySelectorAll<HTMLElement>('.cinema-nameplate[data-person-key]')]
        .find((node) => node.dataset.personKey === personKey) ?? null : null;
      const replacementStartTime = desired.dance && frame && existing && existing.frame !== frame
        ? existing.startTime : null;
      if (replacementStartTime !== null && existing) {
        cancelPersonDance(existing);
        danceRef.current = null;
        existing = null;
      }
      if (desired.dance && frame && existing && existing.frame === frame && existing.tilt.playState !== 'finished') {
        existing.closing = false;
        updatePersonHopFrames(existing.hop, hop);
        updatePersonHopFrames(existing.nameHop, hop);
        setDanceIterations(existing.hop, Number.POSITIVE_INFINITY);
        setDanceIterations(existing.tilt, Number.POSITIVE_INFINITY);
        setDanceIterations(existing.nameHop, Number.POSITIVE_INFINITY);
        if (existing.nameplate !== nameplate) {
          existing.nameHop?.cancel();
          const animation = nameplate?.animate(personHopFrames(hop), { duration: 475, iterations: Number.POSITIVE_INFINITY, fill: 'both' }) ?? null;
          if (animation) animation.startTime = existing.startTime;
          existing.nameHop = animation;
          existing.nameplate = nameplate;
        }
        return;
      }
      if (desired.dance && frame && existing?.tilt.playState === 'finished') {
        cancelPersonDance(existing);
        danceRef.current = null;
      }
      if (desired.dance && frame && !danceRef.current) {
        const startTime = replacementStartTime ?? desired.startTime;
        const bodyHop = frame.animate(personHopFrames(hop), { duration: 475, iterations: Number.POSITIVE_INFINITY, fill: 'both' });
        const tilt = frame.animate(personTiltFrames(), { duration: 950, iterations: Number.POSITIVE_INFINITY, fill: 'both' });
        const nameHop = nameplate?.animate(personHopFrames(hop), { duration: 475, iterations: Number.POSITIVE_INFINITY, fill: 'both' }) ?? null;
        bodyHop.startTime = startTime;
        tilt.startTime = startTime;
        if (nameHop) nameHop.startTime = startTime;
        const entry: PersonDanceAnimations = { frame, nameplate, hop: bodyHop, tilt, nameHop, startTime, closing: false };
        tilt.onfinish = () => {
          if (danceRef.current !== entry || !entry.closing || desiredRef.current.dance) return;
          cancelPersonDance(entry);
          danceRef.current = null;
          setDanceClipActive(false);
        };
        danceRef.current = entry;
        setDanceClipActive(true);
        return;
      }
      if (!desired.dance && existing && !existing.closing) {
        const currentTime = typeof existing.tilt.currentTime === 'number' ? existing.tilt.currentTime : 0;
        const cycles = Math.max(1, Math.floor(currentTime / 950) + 1);
        existing.closing = true;
        setDanceIterations(existing.hop, cycles * 2);
        setDanceIterations(existing.tilt, cycles);
        setDanceIterations(existing.nameHop, cycles * 2);
      }
    };
    reconcileRef.current = reconcile;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    media.addEventListener('change', reconcile);
    reconcile();
    return () => {
      media.removeEventListener('change', reconcile);
      if (reconcileRef.current === reconcile) reconcileRef.current = null;
      cancelPersonDance(danceRef.current);
      danceRef.current = null;
    };
  }, [personKey, stageRef]);
  useLayoutEffect(() => {
    if (!settled) return;
    // Tên chờ nhân vật vẽ xong rồi mới hiện, để hai thứ vào ghế cùng lúc.
    const nameplate = [...stageRef.current?.querySelectorAll<HTMLElement>('.cinema-nameplate[data-person-key]') ?? []]
      .find((node) => node.dataset.personKey === personKey);
    if (nameplate) nameplate.dataset.ready = '';
  }, [item.safeName, personKey, settled, stageRef]);
  useLayoutEffect(() => {
    const head = frameRef.current?.querySelector<HTMLElement>('.cinema-person-head');
    const signature = renderState?.signature;
    if (!rendered || !settled || entered || !head || !signature) return;
    if (head.getAnimations().length === 0) onPersonEntered(personKey, signature);
  }, [entered, onPersonEntered, personKey, renderState?.signature, rendered, settled]);
  useLayoutEffect(() => { reconcileRef.current?.(); }, [danceStartTime, hop, motionEnabled, person.dance, rendered]);

  if (!item.occupant || (!rendered && !settled)) return null;
  const frameDance = person.dance && motionEnabled;
  const { frameLeft, frameTop, frameWidth, frameHeight, pivotX, pivotY } = geometry;
  const clip = cinemaDanceClip(item, { left: frameLeft, top: frameTop, width: frameWidth, height: frameHeight });
  const danceDataUrl = danceClipActive ? rendered?.danceDataUrl : undefined;
  const bodyClipPath = danceClipActive && !danceDataUrl
    ? `polygon(0 0, 100% 0, 100% ${clip.top}px, ${clip.right}px ${clip.top}px, ${clip.right}px 100%, ${clip.left}px 100%, ${clip.left}px ${clip.top}px, 0 ${clip.top}px)`
    : undefined;
  const style = {
    left: `${frameLeft}px`, top: `${frameTop}px`, width: `${frameWidth}px`, height: `${frameHeight}px`,
    transformOrigin: `${((pivotX - frameLeft) / Math.max(1, frameWidth)) * 100}% ${((pivotY - frameTop) / Math.max(1, frameHeight)) * 100}%`,
  } as CSSProperties;
  return <div ref={frameRef} className={`cinema-hype-person${frameDance ? ' cinema-hype-dancer' : ''}`}
    data-testid="cinema-audience-slot" data-player-id={item.playerId ?? ''} data-seat-id={item.seat.seatId}
    data-person-key={personKey} data-sprite-id={item.spriteId ?? ''} data-rank={item.rank ?? ''}
    data-hop-height={geometry.hopHeight}
    data-row={item.seat.row} data-column={item.seat.column} data-hype-dance={person.dance ? 'on' : 'off'} data-entry-complete={entered ? 'true' : 'false'}
    data-head-left={item.headLeft ?? frameLeft} data-head-top={item.headTop ?? frameTop}
    data-head-width={item.headWidth ?? frameWidth} data-head-height={item.headHeight ?? item.headWidth ?? frameWidth}
    data-nameplate-top={item.nameplateTop} data-body-height={frameHeight} data-pivot-x={pivotX} data-pivot-y={pivotY} aria-hidden="true" style={style}>
    {rendered ? <img className="cinema-occupant cinema-person-head" data-testid="cinema-person-head" data-seat-id={item.seat.seatId} src={danceDataUrl ?? rendered.dataUrl} data-dance-clip={danceClipActive ? 'on' : 'off'} alt="" data-enter=""
      onAnimationEnd={(event: ReactAnimationEvent<HTMLImageElement>) => {
        if (event.animationName === 'cinema-person-enter' && renderState?.signature)
          onPersonEntered(personKey, renderState.signature);
      }}
      style={{ left: 0, top: 0, width: '100%', height: '100%', clipPath: bodyClipPath, animationDelay: `${person.enterDelayMs ?? 0}ms` }} />
      : <div className="cinema-occupant cinema-person-head" data-testid="cinema-person-head" data-seat-id={item.seat.seatId} style={{ left: 0, top: 0, width: '100%', height: '100%', clipPath: bodyClipPath }}>
        <i className="cinema-head-fallback" data-testid="cinema-head-fallback" aria-hidden="true" />
      </div>}
  </div>;
});

function SeatHead({ item, reflection = false }: { item: CinemaAudiencePosition; reflection?: boolean }) {
  const [rendered, setRendered] = useState<Awaited<ReturnType<typeof renderCinemaChibi>>>(null);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    let active = true;
    setRendered(null);
    setSettled(false);
    void renderCinemaChibi(item).then((next) => { if (active) { setRendered(next); setSettled(true); } });
    return () => { active = false; };
  }, [item.chairHeight, item.chairWidth, item.depth, item.headTop, item.headWidth, item.occupant,
    item.seat.footY, item.seat.scale, item.seat.seatId, item.seat.x, item.spriteSrc]);
  if (!item.occupant || (!rendered && !settled)) return null;
  const fallbackWidth = item.headWidth ?? item.chairWidth * 0.68;
  const fallbackHeight = Math.round(item.chairWidth * 0.72);
  return rendered ? <img className="cinema-occupant cinema-person-head" data-testid="cinema-person-head" data-seat-id={item.seat.seatId} src={rendered.dataUrl} alt=""
    style={{ left: `${rendered.left}px`, top: `${rendered.top}px`, width: `${rendered.width}px`, height: `${rendered.height}px` }} />
    : <div className="cinema-occupant cinema-person-head" data-testid="cinema-person-head" data-seat-id={item.seat.seatId}
      style={{ left: `${item.seat.x - fallbackWidth / 2}px`, top: `${item.headTop ?? item.chairTop - fallbackHeight}px`, width: `${fallbackWidth}px`, height: `${fallbackHeight}px` }}>
      <i className="cinema-head-fallback" data-testid={reflection ? undefined : 'cinema-head-fallback'} aria-hidden="true" />
    </div>;
}

function SeatNameplate({ item, person, motionEnabled }: { item: CinemaAudiencePosition; person: CinemaPersonHype; motionEnabled: boolean }) {
  const hopHeight = item.headHeight ?? item.headWidth ?? item.nameplateHeight;
  const hop = Math.max(1, hopHeight * 0.13);
  if (!item.occupant || !item.safeName) return null;
  return <span className={`cinema-nameplate${person.dance && motionEnabled ? ' cinema-hype-nameplate-dancer' : ''}`} data-testid="cinema-nameplate" data-seat-id={item.seat.seatId}
    data-player-id={item.playerId ?? ''} data-person-key={cinemaPersonKey(item)} data-hype-dance={person.dance ? 'on' : 'off'}
    data-rank={item.rank ?? ''} data-row={item.seat.row} data-column={item.seat.column} data-tier={item.nameplateTier} data-enter=""
    title={item.safeName}
    style={{ animationDelay: `${person.enterDelayMs ?? 0}ms`, left: `${item.nameplateLeft}px`, top: `${item.nameplateTop}px`, width: `${item.nameplateWidth}px`, height: `${item.nameplateHeight}px`, fontSize: `${item.nameplateFontSize}px`, paddingInline: `${item.nameplatePadding}px`, '--cinema-nameplate-border': item.seat.row >= 5 ? '2px' : '1px', '--hype-hop': `${hop}px` } as CSSProperties}>
    {item.nameplateTier !== 'audience' && <span className="cinema-nameplate-crown" aria-hidden="true">{item.nameplateTier === 'top' ? '♥' : '♛'}</span>}
    <b>{normalizeCinemaText(item.nameplateText ?? '')}</b>
  </span>;
}

function CinemaChairShadow({ item, reflection = false }: { item: CinemaAudiencePosition; reflection?: boolean }) {
  const width = item.chairWidth * 2;
  const height = Math.round(60 * item.seat.scale) + 20;
  return <i className="cinema-chair-shadow" aria-hidden="true" data-seat-id={reflection ? undefined : item.seat.seatId}
    style={{ left: `${item.seat.x - item.chairWidth}px`, top: `${item.seat.footY - Math.round(10 * item.seat.scale) - 4}px`, width: `${width}px`, height: `${height}px`, '--cinema-shadow-blur': `${Math.max(2, 4 * item.seat.scale)}px`, '--cinema-shadow-ellipse': `${Math.round(22 * item.seat.scale) + 6}px`, '--cinema-depth': item.depth } as CSSProperties} />;
}

function CinemaHeadShadow({ item, reflection = false }: { item: CinemaAudiencePosition; reflection?: boolean }) {
  if (!item.occupant) return null;
  return <i className="cinema-head-shadow" aria-hidden="true" data-seat-id={reflection ? undefined : item.seat.seatId}
    style={{ left: `${item.chairLeft}px`, top: `${item.chairTop}px`, width: `${item.chairWidth}px`, height: `${Math.round(item.chairHeight * 0.5)}px`, '--cinema-head-shadow-blur': `${Math.max(2, 6 * item.seat.scale)}px` } as CSSProperties} />;
}

function AudienceView({ snapshot, layout, reflection = false, personByKey, renderedPeople, onPersonEntered,
  danceStartTimes, motionEnabled = false, stageRef }: {
  snapshot: Pick<CinemaSnapshot, 'audience'>;
  layout?: CinemaAudiencePosition[];
  reflection?: boolean;
  personByKey?: ReadonlyMap<string, CinemaPersonHype>;
  renderedPeople?: ReadonlyMap<string, CinemaPersonRenderState>;
  onPersonEntered?: (personKey: string, signature: string) => void;
  danceStartTimes?: ReadonlyMap<string, number>;
  motionEnabled?: boolean;
  motionKey?: string;
  stageRef?: RefObject<HTMLDivElement | null>;
}) {
  const fallbackLayout = useMemo(() => cinemaAudienceLayout(snapshot.audience.slots), [snapshot.audience.slots]);
  const audienceLayout = layout ?? fallbackLayout;
  const rows = [...new Set(audienceLayout.map((item) => item.seat.row))];
  const renderHeads = (items: CinemaAudiencePosition[]) => <>
    {items.filter((item) => item.occupant).map((item) => {
      if (reflection) return <SeatHead key={`head-${item.seat.seatId}`} item={item} reflection={reflection} />;
      const personKey = cinemaPersonKey(item);
      return <HypePerson key={personKey} item={item} person={personByKey?.get(personKey) ?? { dance: false, light: false }}
        renderState={renderedPeople?.get(personKey)} onPersonEntered={onPersonEntered ?? (() => undefined)}
        danceStartTime={danceStartTimes?.get(personKey) ?? 0} motionEnabled={motionEnabled} stageRef={stageRef!} />;
    })}
  </>;
  return <section className={`cinema-audience ${reflection ? 'cinema-audience-reflection-source' : ''}`} data-layer="7" data-testid={reflection ? undefined : 'cinema-audience'} aria-label={reflection ? undefined : normalizeCinemaText(CINEMA_COPY.audienceLabel)} aria-hidden={reflection || undefined}>
    {rows.map((row) => {
      const items = audienceLayout.filter((item) => item.seat.row === row);
      const footY = items[0]!.seat.footY;
      const nextFootY = audienceLayout.find((item) => item.seat.row === row + 1)?.seat.footY ?? 1920;
      const edgeHeight = items[0]!.seat.stepEdgeY - footY;
      return <div className={`cinema-seat-row cinema-seat-row-${row}`} key={row} data-row={reflection ? undefined : row} data-testid={reflection ? undefined : 'cinema-seat-row'} style={{ zIndex: row, '--cinema-depth': items[0]!.depth } as CSSProperties}>
        {row === 1 && <i className="cinema-row1-feather" data-testid={reflection ? undefined : 'cinema-row1-feather'} aria-hidden="true" />}
        <i className="cinema-step" data-testid={reflection ? undefined : 'cinema-step'} data-row={reflection ? undefined : row} style={{ top: `${footY}px`, height: `${nextFootY - footY}px`, '--cinema-step-edge-height': `${edgeHeight}px`, '--cinema-step-line-width': `${Math.max(1, Math.round(2 * items[0]!.seat.scale))}px`, '--cinema-step-glow-alpha': `${0.6 + 0.4 * (row / 6)}` } as CSSProperties} aria-hidden="true" />
        {renderHeads(items)}
        {items.map((item) => <CinemaChairShadow key={`shadow-${item.seat.seatId}`} item={item} reflection={reflection} />)}
        {items.map((item) => <SeatChair key={`seat-${item.seat.seatId}`} item={item} reflection={reflection} />)}
        {items.filter((item) => item.occupant).map((item) => <CinemaHeadShadow key={`head-shadow-${item.seat.seatId}`} item={item} reflection={reflection} />)}
      </div>;
    })}
  </section>;
}

const Audience = memo(AudienceView, (previous, next) => {
  if (previous.reflection !== next.reflection) return false;
  if (previous.motionKey !== next.motionKey || previous.motionEnabled !== next.motionEnabled) return false;
  if (previous.renderedPeople !== next.renderedPeople || previous.onPersonEntered !== next.onPersonEntered
    || previous.danceStartTimes !== next.danceStartTimes) return false;
  const left = previous.snapshot.audience;
  const right = next.snapshot.audience;
  return left.variant === right.variant && left.slots.length === right.slots.length
    && left.slots.every((slot, index) => {
      const other = right.slots[index];
      return Boolean(other && slot.slotId === other.slotId && slot.playerId === other.playerId
        && slot.spriteId === other.spriteId && slot.safeDisplayName === other.safeDisplayName
        && slot.likeCount === other.likeCount && slot.rank === other.rank);
    });
});

function CinemaNameplatesView({ snapshot, personByKey, motionEnabled, motionKey }: {
  snapshot: Pick<CinemaSnapshot, 'audience'>;
  personByKey: ReadonlyMap<string, CinemaPersonHype>;
  motionEnabled: boolean;
  motionKey: string;
}) {
  const layout = useMemo(() => cinemaAudienceLayout(snapshot.audience.slots), [snapshot.audience.slots]);
  return <section className="cinema-nameplates" data-layer="10" data-testid="cinema-nameplates" aria-hidden="true">
    {layout.map((item) => <SeatNameplate key={`name-${cinemaPersonKey(item)}`} item={item}
      person={personByKey.get(cinemaPersonKey(item)) ?? { dance: false, light: false }} motionEnabled={motionEnabled} />)}
  </section>;
}

const CinemaNameplates = memo(CinemaNameplatesView, (previous, next) => previous.motionKey === next.motionKey
  && previous.motionEnabled === next.motionEnabled
  && previous.snapshot.audience.variant === next.snapshot.audience.variant
  && previous.snapshot.audience.slots.length === next.snapshot.audience.slots.length
  && previous.snapshot.audience.slots.every((slot, index) => {
    const other = next.snapshot.audience.slots[index];
    return Boolean(other && slot.slotId === other.slotId && slot.playerId === other.playerId
      && slot.spriteId === other.spriteId && slot.safeDisplayName === other.safeDisplayName
      && slot.likeCount === other.likeCount && slot.rank === other.rank);
  }));

const CinemaHypeLitStick = memo(function CinemaHypeLitStick({ item, person, rendered, ledSettings, motionEnabled, danceStartTime, clockOffsetMs }: {
  item: CinemaAudiencePosition;
  person: CinemaPersonHype;
  rendered: RenderedCinemaChibi;
  ledSettings: CinemaHypeLedSettings;
  motionEnabled: boolean;
  danceStartTime: number;
  clockOffsetMs: number;
}) {
  const geometry = cinemaHypeStickGeometry(item, rendered);
  const hop = Math.max(1, geometry.hopHeight * 0.13);
  const personKey = cinemaPersonKey(item);
  const frameRef = useRef<HTMLDivElement>(null);
  const danceRef = useRef<PersonDanceAnimations | null>(null);
  const desiredRef = useRef({ dance: person.dance, motionEnabled, startTime: danceStartTime });
  const reconcileRef = useRef<(() => void) | null>(null);
  desiredRef.current = { dance: person.dance, motionEnabled, startTime: danceStartTime };
  useLayoutEffect(() => {
    const reconcile = () => {
      const frame = frameRef.current;
      const desired = desiredRef.current;
      let existing = danceRef.current;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!desired.motionEnabled || reduced) {
        cancelPersonDance(existing);
        danceRef.current = null;
        return;
      }
      if (desired.dance && frame && existing && existing.frame === frame && existing.tilt.playState !== 'finished') {
        existing.closing = false;
        updatePersonHopFrames(existing.hop, hop);
        setDanceIterations(existing.hop, Number.POSITIVE_INFINITY);
        setDanceIterations(existing.tilt, Number.POSITIVE_INFINITY);
        return;
      }
      if (desired.dance && existing?.tilt.playState === 'finished') {
        cancelPersonDance(existing);
        danceRef.current = null;
        existing = null;
      }
      if (desired.dance && frame && !danceRef.current) {
        const startTime = desired.startTime;
        const hopAnimation = frame.animate(personHopFrames(hop), { duration: 475, iterations: Number.POSITIVE_INFINITY, fill: 'both' });
        const tilt = frame.animate(personTiltFrames(), { duration: 950, iterations: Number.POSITIVE_INFINITY, fill: 'both' });
        hopAnimation.startTime = startTime;
        tilt.startTime = startTime;
        const entry: PersonDanceAnimations = { frame, nameplate: null, hop: hopAnimation, tilt, nameHop: null, startTime, closing: false };
        tilt.onfinish = () => {
          if (danceRef.current !== entry || !entry.closing || desiredRef.current.dance) return;
          cancelPersonDance(entry);
          danceRef.current = null;
        };
        danceRef.current = entry;
        return;
      }
      if (!desired.dance && existing && !existing.closing) {
        const currentTime = typeof existing.tilt.currentTime === 'number' ? existing.tilt.currentTime : 0;
        const cycles = Math.max(1, Math.floor(currentTime / 950) + 1);
        existing.closing = true;
        setDanceIterations(existing.hop, cycles * 2);
        setDanceIterations(existing.tilt, cycles);
      }
    };
    reconcileRef.current = reconcile;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    media.addEventListener('change', reconcile);
    reconcile();
    return () => {
      media.removeEventListener('change', reconcile);
      if (reconcileRef.current === reconcile) reconcileRef.current = null;
      cancelPersonDance(danceRef.current);
      danceRef.current = null;
    };
  }, [personKey]);
  useLayoutEffect(() => { reconcileRef.current?.(); }, [danceStartTime, hop, motionEnabled, person.dance]);

  const { frameLeft, frameTop, frameWidth, frameHeight, pivotX, pivotY, stickTop, stickHeight,
    stickNameplateExposedHeight, stickHeadWidth, stickWidth, stickPivotX, stickPivotY, stickSide,
    stickGroup, stickExposedHeight, blur } = geometry;
  const phaseMs = ((Date.now() + clockOffsetMs) % 1_200 + 1_200) % 1_200;
  const led = ledStickFrame(motionEnabled ? Date.now() + clockOffsetMs : 0, motionEnabled ? ledSettings : { ...ledSettings, pattern: 'STEADY' },
    item.playerId ?? personKey, item.seat.column);
  return <div ref={frameRef} className={`cinema-hype-lit-person${person.dance && motionEnabled ? ' cinema-hype-dancer' : ''}`}
    data-player-id={item.playerId ?? ''} data-seat-id={item.seat.seatId} data-person-key={personKey}
    data-row={item.seat.row} data-hop-height={geometry.hopHeight} data-hype-dance={person.dance ? 'on' : 'off'} aria-hidden="true"
    style={{ left: `${frameLeft}px`, top: `${frameTop}px`, width: `${frameWidth}px`, height: `${frameHeight}px`,
      zIndex: item.seat.row, transformOrigin: `${((pivotX - frameLeft) / Math.max(1, frameWidth)) * 100}% ${((pivotY - frameTop) / Math.max(1, frameHeight)) * 100}%` }}>
    <i className="cinema-hype-lit-stick" data-testid="cinema-hype-light-stick"
      data-player-id={item.playerId ?? ''} data-seat-id={item.seat.seatId} data-row={item.seat.row} data-column={item.seat.column}
      data-led-group={stickGroup} data-hype-stick-state="shown" data-hype-animated={motionEnabled ? 'true' : 'false'}
      data-hype-glow-alpha="0.55" data-stick-top={stickTop} data-stick-height={stickHeight} data-stick-pivot-x={stickPivotX}
      data-stick-pivot-y={stickPivotY} data-stick-width={stickWidth} data-stick-head-width={stickHeadWidth}
      data-stick-blur={blur} data-stick-side={stickSide} data-stick-exposed-height={stickExposedHeight}
      data-stick-nameplate-exposed-height={stickNameplateExposedHeight} aria-hidden="true"
      style={{ left: `${stickPivotX - frameLeft - stickWidth / 2}px`, top: `${stickTop - frameTop}px`, width: `${stickWidth}px`,
        height: `${stickExposedHeight}px`, transformOrigin: `50% ${stickHeight}px`, '--hype-stick-color': led.color,
        '--hype-stick-opacity': String(led.brightnessPercent / 100),
        '--hype-stick-blur': `${blur}px`, '--hype-column-delay': `${120 * item.seat.column}ms`,
        '--hype-stick-wave-phase': `${phaseMs}ms` } as CSSProperties}>
      <b aria-hidden="true" />
    </i>
  </div>;
});

function CinemaHypeLitSticks({ layout, personByKey, renderedPeople, danceStartTimes, ledSettings, motionEnabled, clockOffsetMs }: {
  layout: CinemaAudiencePosition[];
  personByKey: ReadonlyMap<string, CinemaPersonHype>;
  renderedPeople: ReadonlyMap<string, CinemaPersonRenderState>;
  danceStartTimes: ReadonlyMap<string, number>;
  ledSettings: CinemaHypeLedSettings;
  motionEnabled: boolean;
  clockOffsetMs: number;
}) {
  return <section className="cinema-hype-lit-sticks" data-layer="8" data-testid="cinema-hype-lit-sticks" aria-hidden="true">
    {layout.map((item) => {
      if (!item.occupant) return null;
      const personKey = cinemaPersonKey(item);
      const person = personByKey.get(personKey);
      const renderState = renderedPeople.get(personKey);
      if (!person?.light || !renderState?.rendered || !renderState.settled || !renderState.entered) return null;
      return <CinemaHypeLitStick key={personKey} item={item} person={person} rendered={renderState.rendered}
        ledSettings={ledSettings} motionEnabled={motionEnabled} danceStartTime={danceStartTimes.get(personKey) ?? 0} clockOffsetMs={clockOffsetMs} />;
    })}
  </section>;
}

function rectanglesOverlap(left: DOMRect, right: DOMRect) {
  return left.left < right.right && left.right > right.left && left.top < right.bottom && left.bottom > right.top;
}

function CinemaHypeBar({ energy, partyUntilMs, restUntilMs, clockOffsetMs, collisionVersion, audienceThreshold, enabled = true, mediaPlaying }: {
  energy: number;
  partyUntilMs: number | null;
  restUntilMs: number | null | undefined;
  clockOffsetMs: number;
  collisionVersion: string;
  audienceThreshold: number;
  enabled?: boolean;
  mediaPlaying: boolean;
}) {
  const barRef = useRef<HTMLElement>(null);
  const [yielded, setYielded] = useState(false);
  const [barNowMs, setBarNowMs] = useState(() => Date.now() + clockOffsetMs);
  const [hintIndex, setHintIndex] = useState(0);
  useLayoutEffect(() => {
    const bar = barRef.current;
    const stage = bar?.closest('.cinema-stage');
    if (!bar || !stage) return;
    const update = () => {
      const barRect = bar.getBoundingClientRect();
      const obstructed = [...stage.querySelectorAll<HTMLElement>(
        '.cinema-mc-layer[data-visible="true"] .cinema-mc-bubble, .cinema-screen-poll .cinema-poll-card',
      )].some((node) => {
        const style = getComputedStyle(node);
        return style.display !== 'none' && style.visibility !== 'hidden'
          && rectanglesOverlap(barRect, node.getBoundingClientRect());
      });
      setYielded((current) => current === obstructed ? current : obstructed);
    };
    update();
    const timer = window.setTimeout(update, 400);
    return () => window.clearTimeout(timer);
  }, [collisionVersion]);
  useEffect(() => {
    setBarNowMs(Date.now() + clockOffsetMs);
    let timer: number | null = null;
    let active = true;
    const update = () => {
      if (!active) return;
      const now = Date.now() + clockOffsetMs;
      setBarNowMs(now);
      const view = resolveCinemaHypeBarView({ energy, partyUntilMs, restUntilMs }, now);
      if (view.phase === 'PARTY') timer = window.setTimeout(update, 100);
      else if (view.phase === 'REST' && partyUntilMs !== null && typeof restUntilMs === 'number') {
        const remaining = restUntilMs - now;
        const nextSecondBoundary = remaining - (Math.ceil(remaining / 1_000) - 1) * 1_000;
        timer = window.setTimeout(update, Math.max(1, nextSecondBoundary));
      }
    };
    update();
    return () => {
      active = false;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [clockOffsetMs, energy, partyUntilMs, restUntilMs]);
  useEffect(() => {
    setHintIndex(0);
    if (!enabled || !mediaPlaying) return;
    const timer = window.setInterval(() => setHintIndex((current) => current === 0 ? 1 : 0), 8_000);
    return () => window.clearInterval(timer);
  }, [enabled, mediaPlaying]);
  const view = resolveCinemaHypeBarView({ energy, partyUntilMs, restUntilMs }, barNowMs);
  const hints = cinemaHypeHintText(audienceThreshold);
  const label = view.phase === 'PARTY' ? 'CẢ RẠP QUẨY!'
    : view.phase === 'REST' ? `NGHỈ LẤY SỨC · ${view.secondsRemaining}s` : 'ĐỘ CHÁY';
  const ariaLabel = view.phase === 'PARTY' ? `Cả rạp quẩy, còn ${view.secondsRemaining} giây`
    : view.phase === 'REST' ? `Nghỉ lấy sức, còn ${view.secondsRemaining} giây` : `Độ cháy, ${view.energy}%`;
  if (!enabled) return <section ref={barRef} className="cinema-hype-bar is-prompt-only" data-testid="cinema-hype-bar"
    data-yielded={yielded ? 'true' : 'false'} data-phase={view.phase} aria-label={hints.promptOnly} aria-hidden={yielded}>
    <b className="cinema-hype-prompt">{hints.promptOnly}</b>
  </section>;
  return <section ref={barRef} className="cinema-hype-bar" data-testid="cinema-hype-bar" data-yielded={yielded ? 'true' : 'false'}
    data-phase={view.phase} data-hint={hintIndex === 0 ? 'command' : 'threshold'} aria-label={ariaLabel} aria-hidden={yielded}>
    <b className="cinema-hype-label">{label}</b>
    <span className="cinema-hype-track" role="progressbar" aria-label={view.phase === 'REST' ? 'Hồi sức' : 'Độ cháy'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={view.energy}>
      <i className="cinema-hype-fill" data-phase={view.phase} style={{ transform: `scaleX(${view.energy / 100})` }} />
    </span>
    <b className="cinema-hype-hint" aria-live="off">
      <span data-hint-copy="command" aria-hidden={hintIndex !== 0}>{hints.command}</span>
      <span data-hint-copy="threshold" aria-hidden={hintIndex !== 1}>{hints.threshold}</span>
    </b>
  </section>;
}

function CinemaHypeAudienceLayers({ snapshot, hype, clockOffsetMs, lightFxEnabled, collisionVersion, stageRef, mediaPlaying, snapshotSource }: {
  snapshot: Pick<CinemaSnapshot, 'audience' | 'likeRules' | 'hypeLed' | 'media'>;
  hype?: CinemaHypeState;
  clockOffsetMs: number;
  lightFxEnabled: boolean;
  collisionVersion: string;
  stageRef: RefObject<HTMLDivElement | null>;
  mediaPlaying: boolean;
  snapshotSource: 'UNKNOWN' | 'GET' | 'WS';
}) {
  const [hypeNowMs, setHypeNowMs] = useState(() => Date.now() + clockOffsetMs);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [renderedPeople, setRenderedPeople] = useState<ReadonlyMap<string, CinemaPersonRenderState>>(() => new Map());
  const danceStartTimesRef = useRef<ReadonlyMap<string, number>>(new Map());
  const audienceLayout = useMemo(() => cinemaAudienceLayout(snapshot.audience.slots), [snapshot.audience.slots]);
  const renderJobsKey = audienceLayout.filter((item) => item.occupant)
    .map((item) => `${cinemaPersonKey(item)}:${cinemaPersonRenderSignature(item)}`).join('\n');
  const clockOffsetRef = useRef(clockOffsetMs);
  clockOffsetRef.current = clockOffsetMs;
  const snapshotSourceRef = useRef(snapshotSource);
  snapshotSourceRef.current = snapshotSource;
  const ledSettings = snapshot.hypeLed ?? DEFAULT_CINEMA_HYPE_LED;
  const ledSettingsKey = JSON.stringify(ledSettings);
  const media = snapshot.media;
  // Position snapshots change on every HTTP/WS poll; do not tear down and rebuild 50 LED styles for those clock samples.
  const mediaTimelineKey = `${media.mediaId ?? ''}:${media.kind ?? ''}:${media.state}:${media.startsAtServerMs ?? ''}`;
  useEffect(() => {
    emitCinemaMusicDebug(`[CinemaMusic] snapshot source=${snapshotSource} speed=${ledSettings.speed} media=${media.mediaId ?? 'null'} kind=${media.kind} state=${media.state} positionMs=${media.positionMs} startsAtServerMs=${media.startsAtServerMs ?? 'null'} hype=${hype?.enabled ? 'on' : 'off'} partyUntilMs=${hype?.partyUntilMs ?? 'null'} actions=${hype?.actions.length ?? 0}`);
  }, [hype?.actions.length, hype?.enabled, hype?.partyUntilMs, ledSettingsKey, mediaTimelineKey, snapshotSource]);
  const [musicBeatData, setMusicBeatData] = useState<{ mediaId: string; result: CinemaMediaBeatsResponse } | null>(null);
  useEffect(() => {
    let active = true;
    let retryTimer = 0;
    const mediaId = media.mediaId;
    setMusicBeatData((current) => current?.mediaId === mediaId ? current : null);
    if (ledSettings.speed !== 'MUSIC' || media.kind !== 'LOCAL' || !mediaId) return () => { active = false; };

    const poll = async () => {
      try {
        const response = await fetch(`/api/cinema/media/${encodeURIComponent(mediaId)}/beats`);
        if (!active) return;
        if (response.status === 202) {
          retryTimer = window.setTimeout(() => { retryTimer = 0; void poll(); }, 1_000);
          return;
        }
        if (!response.ok || response.headers.get('x-cinema-beat-status') !== 'READY') return;
        const parsed = CinemaMediaBeatsResponseSchema.safeParse(await response.json());
        if (!active || !parsed.success || parsed.data.bpm === null || parsed.data.confidence < 0.3) return;
        setMusicBeatData({ mediaId, result: parsed.data });
      } catch {
        // Analysis and fetch errors leave the normal LED speed active.
      }
    };
    void poll();
    return () => {
      active = false;
      if (retryTimer) window.clearTimeout(retryTimer);
    };
  }, [ledSettings.speed, media.kind, media.mediaId]);
  const serverNowMs = hypeNowMs;
  const resolvedMotion = useMemo(() => resolveCinemaHypeMotion(hype, serverNowMs), [hype, serverNowMs]);
  const nextExpiryMs = hype?.enabled ? resolvedMotion.nextExpiryMs : null;
  const partyActive = resolvedMotion.partyActive;
  const enterDelayByKeyRef = useRef<ReadonlyMap<string, number>>(new Map());
  const personByKey = useMemo(() => {
    const people = new Map<string, CinemaPersonHype>();
    const enterDelays = cinemaEnterDelays(enterDelayByKeyRef.current,
      audienceLayout.filter((item) => item.occupant).map(cinemaPersonKey));
    enterDelayByKeyRef.current = enterDelays;
    for (const item of audienceLayout) {
      if (!item.occupant) continue;
      const actions = item.playerId ? resolvedMotion.byPlayer.get(item.playerId) ?? [] : [];
      const key = cinemaPersonKey(item);
      people.set(key, { ...resolvePersonHype(actions, partyActive, item.seat, serverNowMs), enterDelayMs: enterDelays.get(key) ?? 0 });
    }
    return people;
  }, [audienceLayout, hypeNowMs, partyActive, resolvedMotion.byPlayer]);
  const danceStartTimes = useMemo(() => {
    const starts = new Map<string, number>();
    for (const item of audienceLayout) {
      if (!item.occupant) continue;
      const key = cinemaPersonKey(item);
      if (!personByKey.get(key)?.dance) continue;
      const existing = danceStartTimesRef.current.get(key);
      starts.set(key, existing ?? cinemaDanceStartTime(clockOffsetMs, partyActive ? 55 * item.seat.column : 0));
    }
    danceStartTimesRef.current = starts;
    return starts;
  }, [audienceLayout, clockOffsetMs, partyActive, personByKey]);
  const onPersonEntered = useCallback((personKey: string, signature: string) => {
    setRenderedPeople((current) => {
      const state = current.get(personKey);
      if (!state || state.signature !== signature || state.entered) return current;
      const next = new Map(current);
      next.set(personKey, { ...state, entered: true });
      return next;
    });
  }, []);
  useEffect(() => {
    let active = true;
    const occupied = audienceLayout.filter((item) => item.occupant);
    const pending = occupied.filter((item) => renderedPeople.get(cinemaPersonKey(item))?.signature !== cinemaPersonRenderSignature(item));
    setRenderedPeople((current) => {
      const next = new Map<string, CinemaPersonRenderState>();
      let changed = current.size !== occupied.length;
      for (const item of occupied) {
        const key = cinemaPersonKey(item);
        const signature = cinemaPersonRenderSignature(item);
        const existing = current.get(key);
        if (existing?.signature === signature) next.set(key, existing);
        else {
          changed = true;
          next.set(key, { signature, rendered: null, settled: false, entered: false });
        }
      }
      return changed ? next : current;
    });
    if (pending.length) {
      void Promise.all(pending.map((item) => renderCinemaChibi(item))).then((results) => {
        if (!active) return;
        setRenderedPeople((current) => {
          let changed = false;
          const next = new Map(current);
          pending.forEach((item, index) => {
            const key = cinemaPersonKey(item);
            const state = next.get(key);
            if (!state || state.signature !== cinemaPersonRenderSignature(item) || state.settled) return;
            next.set(key, { ...state, rendered: results[index] ?? null, settled: true });
            changed = true;
          });
          return changed ? next : current;
        });
      });
    }
    return () => { active = false; };
  }, [renderJobsKey]);
  const hasLight = [...personByKey.values()].some((person) => person.light);
  const motionEnabled = lightFxEnabled && !prefersReducedMotion;
  const motionKey = `${hype?.enabled ? resolvedMotion.key : 'off'}:${motionEnabled ? 'motion' : 'static'}`;
  useEffect(() => {
    if (nextExpiryMs === null) return;
    const timer = window.setTimeout(() => setHypeNowMs(Date.now() + clockOffsetMs), Math.max(0, nextExpiryMs - (Date.now() + clockOffsetMs)));
    return () => window.clearTimeout(timer);
  }, [clockOffsetMs, nextExpiryMs]);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let timer: number | null = null;
    let active = true;
    let lastMusicActive: boolean | null = null;
    const beats = musicBeatData?.mediaId === media.mediaId ? musicBeatData.result : null;
    let video: HTMLVideoElement | null = null;
    const litSticks = stage.querySelector<HTMLElement>('.cinema-hype-lit-sticks');
    let pulseAnimation: Animation | null = null;
    let pulseIndex: number | null = null;
    let pulseNeedsRephase = false;
    const cancelScheduledUpdate = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = null;
    };
    const cancelMusicPulse = () => {
      pulseAnimation?.cancel();
      pulseAnimation = null;
      pulseIndex = null;
      litSticks?.style.removeProperty('opacity');
      litSticks?.removeAttribute('data-music-pulse-index');
      pulseNeedsRephase = false;
    };
    const clear = () => {
      cancelMusicPulse();
      delete stage.dataset.hypeLedMode;
      delete stage.dataset.hypeLedBeat;
      delete stage.dataset.hypeLedBright;
      delete stage.dataset.hypeLedCustom;
      delete stage.dataset.musicActive;
      delete stage.dataset.hypeLedSpeed;
      stage.style.removeProperty('--hype-led-a');
      stage.style.removeProperty('--hype-led-b');
      stage.style.removeProperty('--hype-wave-phase');
      stage.querySelectorAll<HTMLElement>('.cinema-hype-lit-stick').forEach((stick) => {
        stick.style.removeProperty('--hype-stick-opacity');
      });
    };
    if (!hype?.enabled || !hasLight) {
      clear();
      return;
    }
    const refresh = (cause: string) => {
      if (!active) return;
      emitCinemaMusicDebug(`[CinemaMusic] videoRefresh cause=${cause} source=${snapshotSourceRef.current} media=${media.mediaId ?? 'null'} heldMatchesCurrent=${video === stage.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]')} connected=${video?.isConnected ?? false} videoMs=${video ? (video.currentTime * 1_000).toFixed(1) : 'null'} readyState=${video?.readyState ?? 'null'} paused=${video?.paused ?? 'null'} seeking=${video?.seeking ?? 'null'}`);
      pulseNeedsRephase = true;
      cancelScheduledUpdate();
      timer = window.setTimeout(update, 0);
    };
    const update = (videoFramePositionMs?: number) => {
      if (!active) return;
      cancelScheduledUpdate();
      const now = Date.now() + clockOffsetRef.current;
      const isMediaPlaying = media.state === 'PLAYING'
        && (media.startsAtServerMs === null || media.startsAtServerMs <= now);
      const videoPositionMs = video && video.readyState >= 2 && !video.paused && !video.ended
        && !video.seeking && Number.isFinite(videoFramePositionMs ?? video.currentTime)
        ? (videoFramePositionMs ?? video.currentTime * 1_000) : null;
      const musicTimeline = ledSettings.speed === 'MUSIC' && beats && beats.confidence >= 0.3
        && beats.bpm !== null && isMediaPlaying && videoPositionMs !== null
        ? cinemaLedMusicTimeline(videoPositionMs, beats.bpm, beats.beatsMs) : null;
      if (musicTimeline && window.__cinemaMusicDebugLog)
        emitCinemaMusicDebug(`[CinemaMusic] update source=${snapshotSourceRef.current} media=${media.mediaId ?? 'null'} beat=${musicTimeline.pulseIndex} videoMs=${videoPositionMs?.toFixed(1) ?? 'null'}`);
      const musicActive = musicTimeline !== null;
      stage.dataset.musicActive = String(musicActive);
      stage.dataset.hypeLedSpeed = ledSettings.speed;
      if (lastMusicActive !== musicActive) {
        const currentVideo = stage.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]');
        emitCinemaMusicDebug(`[CinemaMusic] musicActive=${musicActive} source=${snapshotSourceRef.current} reason=${JSON.stringify({
          speed: ledSettings.speed,
          mediaId: media.mediaId,
          beatData: beats ? { bpm: beats.bpm, count: beats.beatsMs.length, confidence: beats.confidence } : null,
          mediaState: media.state,
          startsAtServerMs: media.startsAtServerMs,
          startsAtDeltaMs: media.startsAtServerMs === null ? null : Math.round(media.startsAtServerMs - now),
          nowServerMs: now,
          videoReadyState: video?.readyState ?? null,
          videoPaused: video?.paused ?? null,
          videoSeeking: video?.seeking ?? null,
          videoConnected: video?.isConnected ?? false,
          heldMatchesCurrent: video === currentVideo,
          currentVideoReadyState: currentVideo?.readyState ?? null,
          currentVideoPaused: currentVideo?.paused ?? null,
          currentVideoSeeking: currentVideo?.seeking ?? null,
          timeline: musicTimeline !== null,
        })}`);
      }
      lastMusicActive = musicActive;
      const playbackSettings = cinemaLedSettingsForPlayback(ledSettings, musicActive);
      const effectiveSettings = motionEnabled ? playbackSettings : { ...playbackSettings, pattern: 'STEADY' as const };
      const pulseEnabled = motionEnabled && musicActive && effectiveSettings.pattern !== 'STEADY';
      const legacyAuto = motionEnabled && isLegacyCinemaLedSettings(playbackSettings);
      // Giảm chuyển động hoặc tắt hiệu ứng: giữ nguyên một màu, không đổi theo đồng hồ.
      const frameNow = motionEnabled ? musicTimeline?.virtualNowMs ?? now : 0;
      const frame = ledFrame(frameNow, effectiveSettings);
      const beatMs = effectiveSettings.speed === 'TAP' ? effectiveSettings.tap?.periodMs ?? 600
        : effectiveSettings.speed === 'SLOW' ? 900 : effectiveSettings.speed === 'FAST' ? 400 : 600;
      const anchor = effectiveSettings.speed === 'TAP' ? effectiveSettings.tap?.anchorServerMs ?? 0 : 0;
      const beat = musicTimeline?.pulseIndex ?? Math.floor((now - anchor) / beatMs);
      const sectionFactor = motionEnabled && musicActive && beats && videoPositionMs !== null
        ? cinemaLedMusicSectionFactor(cinemaLedMusicSectionAt(videoPositionMs, beats.sections)) : 1;
      stage.dataset.hypeLedMode = frame.mode;
      stage.dataset.hypeLedBeat = String(beat);
      stage.dataset.hypeLedBright = beat % 2 === 0 ? 'high' : 'low';
      if (legacyAuto) {
        delete stage.dataset.hypeLedCustom;
        stage.style.setProperty('--hype-led-a', frame.colorA);
        stage.style.setProperty('--hype-led-b', frame.colorB);
      } else {
        stage.dataset.hypeLedCustom = 'true';
        for (const stick of stage.querySelectorAll<HTMLElement>('.cinema-hype-lit-stick')) {
          const playerId = stick.dataset.playerId ?? stick.dataset.seatId ?? '';
          const column = Number(stick.dataset.column ?? 0);
          const sample = ledStickFrame(frameNow, effectiveSettings, playerId, column);
          let brightnessPercent = sample.brightnessPercent;
          if (musicActive && (effectiveSettings.pattern === 'BLINK' || effectiveSettings.pattern === 'AUTO')) {
            brightnessPercent = effectiveSettings.brightnessPercent;
          } else if (musicActive && brightnessPercent < effectiveSettings.brightnessPercent) {
            brightnessPercent = effectiveSettings.brightnessPercent * 0.75;
          }
          stick.style.setProperty('--hype-stick-color', sample.color);
          stick.style.setProperty('--hype-stick-opacity', String((brightnessPercent * sectionFactor) / 100));
        }
      }
      if (pulseEnabled && musicTimeline && beats?.bpm && video && videoPositionMs !== null && litSticks) {
        const beatStride = beats.bpm > 120 ? 2 : 1;
        const activeBeatPositionMs = musicTimeline.pulseIndex >= 0
          ? beats.beatsMs[musicTimeline.pulseIndex * beatStride] : undefined;
        const intervalMs = activeBeatPositionMs === undefined
          ? 0 : musicTimeline.nextBeatPositionMs - activeBeatPositionMs;
        if (activeBeatPositionMs === undefined || !Number.isFinite(intervalMs) || intervalMs <= 0) {
          cancelMusicPulse();
        } else if (pulseIndex !== musicTimeline.pulseIndex || pulseAnimation === null || pulseNeedsRephase) {
          const isConsecutiveBeat = pulseIndex !== null && pulseIndex !== musicTimeline.pulseIndex && !pulseNeedsRephase;
          pulseAnimation?.cancel();
          const playbackRate = Math.max(0.25, video.playbackRate);
          const durationMs = intervalMs / playbackRate;
          const riseOffset = Math.min(1, 20 / durationMs);
          try {
            pulseAnimation = litSticks.animate([
              { opacity: 0.45, offset: 0 },
              { opacity: 1, offset: riseOffset },
              { opacity: 0.94, offset: Math.min(1, 56 / durationMs), easing: 'ease-out' },
              { opacity: 0.45, offset: 1 },
            ], { duration: durationMs, fill: 'both', easing: 'linear' });
            pulseAnimation.currentTime = isConsecutiveBeat ? 0 : Math.max(0, Math.min(durationMs,
              (videoPositionMs - activeBeatPositionMs) / playbackRate));
            pulseIndex = musicTimeline.pulseIndex;
            litSticks.dataset.musicPulseIndex = String(pulseIndex);
            pulseNeedsRephase = false;
          } catch {
            cancelMusicPulse();
          }
        }
      } else if (!video?.seeking) {
        cancelMusicPulse();
      }
      if (frame.mode === 'wave' && legacyAuto) {
        const phase = `${now % 1_200}ms`;
        stage.style.setProperty('--hype-wave-phase', phase);
        for (const stick of stage.querySelectorAll<HTMLElement>('.cinema-hype-lit-stick'))
          stick.style.setProperty('--hype-stick-wave-phase', phase);
      }
      // Sáng đều vẫn phải theo đồng hồ khi màu là Tự đổi, nếu không que vào sau sẽ lệch màu cả rạp.
      if (motionEnabled && (effectiveSettings.pattern !== 'STEADY' || effectiveSettings.colorMode === 'AUTO' || musicActive)) {
        const nextSectionPositionMs = musicActive && beats && videoPositionMs !== null
          ? beats.sections.reduce((next, section) => {
            for (const boundary of [section.startMs, section.endMs])
              if (boundary > videoPositionMs && boundary < next) next = boundary;
            return next;
          }, Number.POSITIVE_INFINITY)
          : Number.POSITIVE_INFINITY;
        const nextMusicPositionMs = musicTimeline
          ? Math.min(musicTimeline.nextBeatPositionMs, nextSectionPositionMs) : Number.POSITIVE_INFINITY;
        if (musicActive && musicTimeline && video && videoPositionMs !== null && Number.isFinite(nextMusicPositionMs)) {
          const scheduledVideo = video;
          const playbackRate = Math.max(0.25, scheduledVideo.playbackRate);
          const waitForBoundary = () => {
            if (!active) return;
            const currentPositionMs = scheduledVideo.currentTime * 1_000;
            if (scheduledVideo.readyState >= 2 && !scheduledVideo.paused && !scheduledVideo.ended && currentPositionMs >= nextMusicPositionMs) {
              update(currentPositionMs);
              return;
            }
            const remainingMs = Math.max(0, (nextMusicPositionMs - currentPositionMs) / playbackRate);
            const delayMs = remainingMs > 50 ? remainingMs - (1_000 / 30) : Math.min(16, Math.max(1, remainingMs - 1));
            timer = window.setTimeout(waitForBoundary, Math.max(1, delayMs));
          };
          const remainingMs = Math.max(0, (nextMusicPositionMs - videoPositionMs) / playbackRate);
          const firstDelayMs = remainingMs > 50 ? remainingMs - (1_000 / 30) : Math.min(16, Math.max(1, remainingMs - 1));
          timer = window.setTimeout(waitForBoundary, Math.max(1, firstDelayMs));
        } else {
          timer = window.setTimeout(update, Math.max(1, nextCinemaLedBoundary(now, effectiveSettings) - now));
        }
      }
    };
    const onPlaying = () => refresh('playing');
    const onPause = () => refresh('pause');
    const onSeeking = () => refresh('seeking');
    const onSeeked = () => refresh('seeked');
    const onEnded = () => refresh('ended');
    const onRateChange = () => refresh('ratechange');
    const attachVideoListeners = (element: HTMLVideoElement, listener: 'addEventListener' | 'removeEventListener') => {
      element[listener]('playing', onPlaying);
      element[listener]('pause', onPause);
      element[listener]('seeking', onSeeking);
      element[listener]('seeked', onSeeked);
      element[listener]('ended', onEnded);
      element[listener]('ratechange', onRateChange);
    };
    const bindCurrentVideo = (scheduleUpdate = true) => {
      const nextVideo = ledSettings.speed === 'MUSIC' && media.kind === 'LOCAL'
        ? stage.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]') : null;
      if (nextVideo === video) return;
      const previousVideo = video;
      if (previousVideo) attachVideoListeners(previousVideo, 'removeEventListener');
      video = nextVideo;
      if (previousVideo) cancelMusicPulse();
      if (video) attachVideoListeners(video, 'addEventListener');
      pulseNeedsRephase = true;
      emitCinemaMusicDebug(`[CinemaMusic] videoBinding source=${snapshotSourceRef.current} media=${media.mediaId ?? 'null'} previousConnected=${previousVideo?.isConnected ?? false} nextConnected=${video?.isConnected ?? false} heldMatchesCurrent=${video === stage.querySelector<HTMLVideoElement>('[data-testid="cinema-screen-video"]')} readyState=${video?.readyState ?? null} paused=${video?.paused ?? null} seeking=${video?.seeking ?? null}`);
      if (scheduleUpdate) {
        cancelScheduledUpdate();
        timer = window.setTimeout(update, 0);
      }
    };
    const videoObserver = new MutationObserver(() => bindCurrentVideo());
    videoObserver.observe(stage, { childList: true, subtree: true });
    bindCurrentVideo(false);
    update();
    return () => {
      active = false;
      cancelScheduledUpdate();
      videoObserver.disconnect();
      if (video) attachVideoListeners(video, 'removeEventListener');
      clear();
    };
  }, [hasLight, hype?.enabled, ledSettingsKey, mediaTimelineKey, musicBeatData, motionEnabled, stageRef]);
  return <>
    {hype?.enabled && <div className="cinema-hype-party-glow" data-active={partyActive ? 'true' : 'false'} data-testid="cinema-hype-party-glow" aria-hidden="true" />}
    <Audience snapshot={snapshot} layout={audienceLayout} personByKey={personByKey} renderedPeople={renderedPeople}
      onPersonEntered={onPersonEntered} danceStartTimes={danceStartTimes} motionEnabled={motionEnabled}
      motionKey={motionKey} stageRef={stageRef} />
    {hype?.enabled && hasLight && <CinemaHypeLitSticks layout={audienceLayout} personByKey={personByKey}
      renderedPeople={renderedPeople} danceStartTimes={danceStartTimes} ledSettings={ledSettings}
      motionEnabled={motionEnabled} clockOffsetMs={clockOffsetMs} />}
    <CinemaNameplates snapshot={snapshot} personByKey={personByKey} motionEnabled={motionEnabled} motionKey={motionKey} />
    {(hype?.enabled || mediaPlaying) && <CinemaHypeBar energy={hype?.energy ?? 0} partyUntilMs={hype?.partyUntilMs ?? null} restUntilMs={hype?.restUntilMs}
      clockOffsetMs={clockOffsetMs} collisionVersion={collisionVersion} audienceThreshold={snapshot.likeRules?.audienceThreshold ?? 100}
      enabled={hype?.enabled ?? false} mediaPlaying={mediaPlaying} />}
  </>;
}

function CinemaScreen({ state, viewState, phase, clockOffsetMs, nowMs, spillRef, mcVisible, mcVoiceActive }: { state: CinemaStateResponse; viewState: CinemaViewState; phase: string | null; clockOffsetMs: number; nowMs: number; spillRef: RefObject<HTMLDivElement>; mcVisible: boolean; mcVoiceActive: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const spillCanvas = useRef<HTMLCanvasElement | null>(null);
  const warnedSpill = useRef(false);
  const reportedDriveReady = useRef(false);
  const reportedDriveError = useRef(false);
  const driveRetry = useRef(new CinemaDriveRetryPolicy());
  const drivePendingSeek = useRef(false);
  const driveRetryAwaitingStable = useRef(false);
  const driveStableSinceMs = useRef<number | null>(null);
  const driveHiddenErrorPending = useRef(false);
  const theme = useTheme();
  const [videoError, setVideoError] = useState(false);
  const [needsAudioGesture, setNeedsAudioGesture] = useState(false);
  const media = state.cinema.media;
  const openPoll = state.cinema.poll.state === 'OPEN' ? state.cinema.poll : null;
  const pollTimer = openPoll
    ? cinemaPollTimerText(openPoll.closesAtMs, nowMs + clockOffsetMs)
    : CINEMA_COPY.pollTimer;
  const pollOtherVotes = openPoll?.tally?.otherCount ?? 0;
  const videoSpillEnabled = state.cinema.fx.videoSpillEnabled;
  const mainVideoVolumePercent = media.kind === 'DRIVE' ? 100 : (state.cinema.fx.mainVideoVolumePercent ?? 100);
  const serverNow = Date.now() + clockOffsetMs;
  const isScheduled = media.state === 'PLAYING' && (media.startsAtServerMs ?? 0) > serverNow;
  const isPlaying = media.state === 'PLAYING' && !isScheduled && !videoError;
  const isEnded = media.state === 'ENDED';
  const hasWaitingImage = theme.cinemaAssets?.['cinema.waitingBackground'];
  const source = media.mediaId
    ? media.kind === 'DRIVE' ? `/cinema/stream/${encodeURIComponent(media.mediaId)}`
      : media.kind === 'LOCAL' ? `/cinema/media/${encodeURIComponent(media.mediaId)}` : ''
    : '';
  const poll = state.cinema.poll;
  const pollResult = poll.state === 'RESULT' ? poll : null;
  const showResultPreview = shouldUseCinemaResultPreview(phase, Boolean(pollResult));
  const result = pollResult
    ? calculateCinemaResult(pollResult.options.map((option) => ({ name: option.label, votes: option.votes })), pollResult.otherCount)
    : showResultPreview ? calculateCinemaResult(CINEMA_COPY.resultRows, CINEMA_COPY.resultOtherVotes) : null;
  const resultRows = result?.rows ?? [];
  const resultFooter = result?.footer ?? '';
  const compactPollOptions = compactCinemaPollOptions(poll);
  const canShowVideo = viewState === 'PLAYING' || viewState === 'POLLC';
  const shouldPlayVideo = shouldPlayCinemaMedia(media.kind, media.state, viewState) && !isScheduled && !videoError;
  const drivePlayerVisible = Boolean(media.kind === 'DRIVE' && source && !videoError
    && (canShowVideo || media.state === 'LOADING' || media.state === 'PAUSED' || media.state === 'PLAYING'));
  const retainRemotePlayer = media.kind === 'YOUTUBE' || media.kind === 'DRIVE';
  const globalVideo = viewState === 'POLLC' && !retainRemotePlayer;
  const retainPausedRemotePlayer = media.state === 'PAUSED' && retainRemotePlayer;
  const retainedPlayerHidden = retainPausedRemotePlayer || (!canShowVideo && media.state !== 'LOADING');
  const shouldPauseHiddenVideo = CINEMA_PAUSE_HIDDEN_MEDIA && isPlaying && retainedPlayerHidden;
  const showPausedRemoteWaitingScreen = viewState === 'POLLC' && retainPausedRemotePlayer;
  const showPausedWaitingScreen = viewState === 'POLLC' && media.state === 'PAUSED';
  const retainedPlayerMuted = (isPlaying || showPausedRemoteWaitingScreen) && retainedPlayerHidden;

  const handleDriveError = (element: HTMLVideoElement) => {
    if (shouldIgnoreCinemaDriveError(shouldPauseHiddenVideo)) {
      driveHiddenErrorPending.current = true;
      driveStableSinceMs.current = null;
      return;
    }
    driveHiddenErrorPending.current = false;
    if (driveStableSinceMs.current !== null && Date.now() - driveStableSinceMs.current >= CINEMA_DRIVE_STABLE_WINDOW_MS)
      driveRetry.current.markStablePlayback();
    driveStableSinceMs.current = null;
    driveRetryAwaitingStable.current = false;
    const retry = driveRetry.current.schedule(() => {
      if (video.current !== element) return;
      drivePendingSeek.current = true;
      driveRetryAwaitingStable.current = true;
      element.load();
    });
    if (retry.kind !== 'exhausted') return;
    if (reportedDriveError.current) return;
    reportedDriveError.current = true;
    void fetch(`/api/cinema/media/${encodeURIComponent(media.mediaId ?? '')}/player-error`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    }).catch(() => undefined);
    setVideoError(true);
  };

  useEffect(() => {
    setVideoError(false);
    setNeedsAudioGesture(false);
    reportedDriveReady.current = false;
    reportedDriveError.current = false;
    driveRetry.current.resetForMedia();
    drivePendingSeek.current = false;
    driveRetryAwaitingStable.current = false;
    driveStableSinceMs.current = null;
    driveHiddenErrorPending.current = false;
    return () => {
      driveRetry.current.cancelPending();
      drivePendingSeek.current = false;
      driveRetryAwaitingStable.current = false;
      driveStableSinceMs.current = null;
      driveHiddenErrorPending.current = false;
    };
  }, [media.mediaId]);
  useEffect(() => {
    if (drivePlayerVisible) return;
    driveRetry.current.cancelPending();
    drivePendingSeek.current = false;
    driveRetryAwaitingStable.current = false;
    driveStableSinceMs.current = null;
  }, [drivePlayerVisible]);
  useEffect(() => {
    if (media.kind !== 'DRIVE' || !shouldPauseHiddenVideo) return;
    // A hidden pause interrupts the stability window without spending a retry.
    driveStableSinceMs.current = null;
  }, [media.kind, shouldPauseHiddenVideo]);
  useEffect(() => {
    if (media.kind !== 'DRIVE' || !shouldHandleDeferredCinemaDriveError({
      playbackSuppressed: shouldPauseHiddenVideo,
      hiddenErrorPending: driveHiddenErrorPending.current,
      hasMediaError: video.current !== null && video.current.error !== null,
    })) return;
    const element = video.current;
    if (!element) return;
    handleDriveError(element);
  }, [media.kind, media.mediaId, shouldPauseHiddenVideo]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const initial = element.volume;
    const target = (mainVideoVolumePercent / 100) * cinemaMcVolumeMultiplier(mcVoiceActive);
    const durationMs = mcVoiceActive ? 80 : 450;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      const progress = Math.min(1, (Date.now() - startedAt) / durationMs);
      element.volume = initial + (target - initial) * progress;
      if (progress >= 1) window.clearInterval(timer);
    }, 20);
    return () => window.clearInterval(timer);
  }, [isPlaying, mcVoiceActive, media.mediaId, media.kind, mainVideoVolumePercent]);
  useEffect(() => {
    const element = video.current;
    if (!element || !source) return;
    let active = true;
    const sync = () => {
      if (!active) return;
      if (shouldPauseHiddenVideo) {
        element.pause();
        return;
      }
      if (!element.duration || !Number.isFinite(element.duration)) return;
      const currentServerTime = Date.now() + clockOffsetMs;
      const targetMs = cinemaPlaybackPositionMs({
        state: media.state, positionMs: media.positionMs, durationMs: media.durationMs,
        startsAtServerMs: media.startsAtServerMs, serverNowMs: currentServerTime,
      });
      const driftMs = element.currentTime * 1000 - targetMs;
      if (Math.abs(driftMs) > 750) {
        element.currentTime = targetMs / 1000;
      }
      if (shouldPlayVideo) {
        if (element.paused) void element.play().catch(async (error: unknown) => {
          if (!active || isCinemaAbortError(error)) return;
          element.muted = true;
          try { await element.play(); if (active) setNeedsAudioGesture(true); }
          catch (retryError: unknown) { if (active && !isCinemaAbortError(retryError)) setVideoError(true); }
        });
      } else element.pause();
    };
    sync();
    const timer = window.setInterval(sync, 250);
    return () => { active = false; window.clearInterval(timer); };
  }, [source, media.mediaId, media.positionMs, media.durationMs, media.startsAtServerMs, media.state, isPlaying, shouldPlayVideo, shouldPauseHiddenVideo, clockOffsetMs]);

  useEffect(() => {
    const target = spillRef.current;
    const element = video.current;
    if (!target || !element || media.kind !== 'LOCAL' || !videoSpillEnabled || !isPlaying) {
      if (target) delete target.dataset.disabled;
      return;
    }
    if (!spillCanvas.current) {
      spillCanvas.current = document.createElement('canvas');
      spillCanvas.current.width = 16;
      spillCanvas.current.height = 4;
    }
    const context = spillCanvas.current.getContext('2d', { willReadFrequently: true });
    if (!context) return;
    delete target.dataset.disabled;
    const sample = () => {
      if (element.readyState < 2 || element.videoWidth <= 0 || element.videoHeight <= 0) return;
      try {
        context.drawImage(element, 0, element.videoHeight * 0.7, element.videoWidth, element.videoHeight * 0.3, 0, 0, 16, 4);
        const pixels = context.getImageData(0, 0, 16, 4).data;
        let red = 0;
        let green = 0;
        let blue = 0;
        for (let index = 0; index < pixels.length; index += 4) {
          red += pixels[index] ?? 0;
          green += pixels[index + 1] ?? 0;
          blue += pixels[index + 2] ?? 0;
        }
        const count = pixels.length / 4;
        target.style.setProperty('--spill', `rgb(${Math.round(red / count)} ${Math.round(green / count)} ${Math.round(blue / count)})`);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'SecurityError') {
          target.dataset.disabled = 'true';
          if (!warnedSpill.current) {
            warnedSpill.current = true;
            console.warn('cinema video spill disabled: SecurityError');
          }
        }
      }
    };
    sample();
    const timer = window.setInterval(sample, 500);
    return () => window.clearInterval(timer);
  }, [media.kind, media.mediaId, media.state, isPlaying, videoSpillEnabled, spillRef]);

  const remotePlayerVisible = Boolean(media.kind === 'YOUTUBE' && media.mediaId && media.remoteId && !videoError
    && (canShowVideo || media.state === 'LOADING' || media.state === 'PAUSED' || media.state === 'PLAYING'));
  const videoElement = remotePlayerVisible && media.mediaId && media.remoteId ? <CinemaYoutubePlayer
    key={media.mediaId}
    mediaId={media.mediaId}
    remoteId={media.remoteId}
    state={media.state as 'LOADING' | 'PLAYING' | 'PAUSED'}
    positionMs={media.positionMs}
    durationMs={media.durationMs}
    startsAtServerMs={media.startsAtServerMs}
    clockOffsetMs={clockOffsetMs}
    muted={retainedPlayerMuted}
    playbackSuppressed={shouldPauseHiddenVideo}
    volumePercent={mainVideoVolumePercent}
    mcVoiceActive={mcVoiceActive}
    isGlobal={globalVideo}
    onFailure={() => setVideoError(true)}
  /> : drivePlayerVisible || (media.kind === 'LOCAL' && (isPlaying || media.state === 'LOADING') && source) ? <video
    ref={video}
    key={media.mediaId}
    className={`cinema-screen-video ${globalVideo ? 'is-global' : ''}`}
    data-testid={media.kind === 'DRIVE' ? 'cinema-drive-video' : 'cinema-screen-video'}
    src={source}
    playsInline
    autoPlay={shouldPlayVideo}
    muted={retainedPlayerMuted || needsAudioGesture}
    preload="auto"
    aria-label={normalizeCinemaText(CINEMA_COPY.videoLabel)}
    onLoadedMetadata={media.kind === 'DRIVE' ? (event) => {
      if (drivePendingSeek.current) {
        const serverNow = Date.now() + clockOffsetMs;
        const startsAt = media.startsAtServerMs ?? serverNow;
        const elapsed = media.state === 'PLAYING' ? Math.max(0, serverNow - startsAt) : 0;
        const targetMs = Math.min(media.durationMs ?? Number.MAX_SAFE_INTEGER, media.positionMs + elapsed);
        try { event.currentTarget.currentTime = targetMs / 1_000; } catch { /* The new source may not be seekable yet. */ }
        drivePendingSeek.current = false;
      }
      if (reportedDriveReady.current) return;
      const durationMs = Math.round(event.currentTarget.duration * 1_000);
      if (Number.isSafeInteger(durationMs) && durationMs >= 1_000 && durationMs <= 43_200_000) {
        reportedDriveReady.current = true;
        void fetch(`/api/cinema/media/${encodeURIComponent(media.mediaId ?? '')}/ready`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ durationMs }),
        }).catch(() => undefined);
      }
    } : undefined}
    onTimeUpdate={media.kind === 'DRIVE' ? (event) => {
      if (shouldMarkCinemaDriveStable({
        retryAwaitingStable: driveRetryAwaitingStable.current,
        playbackSuppressed: shouldPauseHiddenVideo,
        paused: event.currentTarget.paused,
        stableSinceMs: driveStableSinceMs.current,
        nowMs: Date.now(),
      })) {
        driveRetry.current.markStablePlayback();
        driveRetryAwaitingStable.current = false;
        driveStableSinceMs.current = null;
      }
    } : undefined}
    onPlaying={media.kind === 'DRIVE' ? () => {
      if (shouldStartCinemaDriveStableWindow({
        retryAwaitingStable: driveRetryAwaitingStable.current,
        playbackSuppressed: shouldPauseHiddenVideo,
        stableSinceMs: driveStableSinceMs.current,
      })) driveStableSinceMs.current = Date.now();
    } : undefined}
    onError={media.kind === 'DRIVE' ? (event) => handleDriveError(event.currentTarget) : () => setVideoError(true)}
  /> : null;
  const audioButton = needsAudioGesture && <button className="cinema-audio-unlock" type="button" data-testid="cinema-audio-unlock" onClick={() => {
    const element = video.current;
    if (!element) return;
    element.muted = false;
    void element.play().then(() => setNeedsAudioGesture(false)).catch((error: unknown) => {
      if (!isCinemaAbortError(error)) setNeedsAudioGesture(true);
    });
  }}>{normalizeCinemaText(CINEMA_COPY.audioUnlock)}</button>;

  const retainedPlayer = videoElement
    ? <div className="cinema-screen-retained-player" data-testid="cinema-screen-retained-player" aria-hidden="true"
        style={{ visibility: retainedPlayerHidden ? 'hidden' : 'visible' }}>{videoElement}</div>
    : null;
  if (viewState === 'IDLE') return <>
    {retainedPlayer}
    <div className="cinema-screen-idle" data-layer="9" data-testid="cinema-screen-idle">
    <i className="cinema-idle-screen" data-testid="cinema-idle-screen" aria-hidden="true" />
    <CinemaIdleBackgroundVideo mediaId={state.cinema.background?.mediaId ?? null} mediaState={media.state} pollState={state.cinema.poll.state} />
    <b className="cinema-idle-title" data-testid="cinema-idle-title">{normalizeCinemaText(measuredCinemaNameplateText(CINEMA_COPY.idleHeading, 900, 48))}</b>
    <i className="cinema-idle-divider" aria-hidden="true" />
    <span className="cinema-idle-subtitle" data-testid="cinema-idle-subtitle">
      <span data-testid="cinema-idle-threshold">{normalizeCinemaText(`Thả tim để lên rạp · Từ ${state.cinema.likeRules?.audienceThreshold ?? 100} tim vào hàng chờ`)}</span>
      <span>{normalizeCinemaText('Thả nhiều nhất ngồi ghế VIP')}</span>
    </span>
    </div>
  </>;
  if (shouldRenderCinemaResult(viewState, Boolean(pollResult), phase)) return <>
    {retainedPlayer}
    <div className={`cinema-screen-result ${mcVisible ? 'is-mc-visible' : ''}`} data-layer="9" data-testid="cinema-screen-result">
    <i className="cinema-screen-dim" data-testid="cinema-screen-dim" aria-hidden="true" />
    <div className="cinema-result-card" data-testid="cinema-result-card-shell">
      <b className="cinema-result-heading" data-testid="cinema-result-heading">{normalizeCinemaText(CINEMA_COPY.resultHeading)}</b>
      <CinemaMeasuredQuestion className="cinema-result-question" testId="cinema-result-question" width={820} fontSize={26}
        text={normalizeCinemaText(pollResult?.title ?? CINEMA_COPY.resultQuestion)} />
      <div className={`cinema-result-rows ${pollResult ? 'is-live-poll-result' : ''}`} data-testid="cinema-result-cards" style={pollResult ? {
        gridTemplateRows: `repeat(${resultRows.length}, minmax(0, ${Math.min(70, (320 - (resultRows.length - 1) * 6) / resultRows.length)}px))`,
      } : undefined}>{resultRows.map((result, index) => {
        return <article className="cinema-result-row" key={result.name} data-testid="cinema-result-card">
        <b className="cinema-result-rank" aria-label={`Hạng ${index + 1}`}>{index + 1}</b>
        <span className="cinema-result-name">{normalizeCinemaText(measuredCinemaNameplateText(result.name, 290, 30))}</span>
        <div className="cinema-result-bar" data-testid="cinema-result-bar"><i style={{ width: `${result.barPercent}%` }} /></div>
        <small data-testid="cinema-result-vote-count">{result.votes.toLocaleString('vi-VN')} <b>({result.percent}%)</b></small>
      </article>;
      })}</div>
      <footer className="cinema-result-footer" data-testid="cinema-result-footer">{normalizeCinemaText(pollResult
        ? `${pollResult.validVotes + pollResult.otherCount} người bình chọn · Khác ${pollResult.otherCount} (${pollResult.otherPercent}%)`
        : resultFooter)}</footer>
    </div>
    </div>
  </>;
  if (viewState === 'POLL' || viewState === 'POLLC') return <>
    {retainedPlayer}
    <div className={`cinema-screen-poll ${viewState === 'POLLC' ? 'is-compact' : ''} ${mcVisible ? 'is-mc-visible' : ''}`} data-layer="9" data-testid="cinema-screen-poll">
    {viewState === 'POLL' && <i className="cinema-screen-dim" data-testid="cinema-screen-dim" aria-hidden="true" />}
    {showPausedWaitingScreen && <>
      <i className="cinema-idle-screen" data-testid="cinema-idle-screen" aria-hidden="true" />
      <CinemaIdleBackgroundVideo mediaId={state.cinema.background?.mediaId ?? null} mediaState={media.state} pollState={state.cinema.poll.state} compactPoll />
      <b className="cinema-idle-title" data-testid="cinema-idle-title">{normalizeCinemaText(measuredCinemaNameplateText(CINEMA_COPY.idleHeading, 900, 48))}</b>
      <i className="cinema-idle-divider" data-testid="cinema-idle-divider" aria-hidden="true" />
      <span className="cinema-idle-subtitle" data-testid="cinema-idle-subtitle">
        <span data-testid="cinema-idle-threshold">{normalizeCinemaText(`Thả tim để lên rạp · Từ ${state.cinema.likeRules?.audienceThreshold ?? 100} tim vào hàng chờ`)}</span>
        <span>{normalizeCinemaText('Thả nhiều nhất ngồi ghế VIP')}</span>
      </span>
    </>}
    <div className={`cinema-poll-card ${viewState === 'POLLC' ? `is-compact ${compactPollOptions.length > 4 ? 'has-two-rows' : ''}` : ''} ${openPoll ? 'has-live-tally' : ''}`} data-testid="cinema-poll-card">
      {viewState === 'POLL' ? <>
        <b className="cinema-poll-heading" data-testid="cinema-poll-heading">{normalizeCinemaText(CINEMA_COPY.pollHeading)}</b>
        <i className="cinema-poll-divider" aria-hidden="true" />
        <CinemaMeasuredQuestion className="cinema-poll-question" testId="cinema-poll-question" width={700} fontSize={46} minFontSize={34}
          text={normalizeCinemaText(openPoll?.title ?? CINEMA_COPY.pollQuestion)} />
        <small className="cinema-poll-subheading" data-testid="cinema-poll-subheading">{normalizeCinemaText(openPoll?.subtitle ?? CINEMA_COPY.pollSubheading)}</small>
        {openPoll && <div className="cinema-poll-result-tally" data-testid="cinema-poll-result-tally" aria-live="polite" style={{
          gridTemplateRows: `repeat(${openPoll.options.length}, minmax(0, ${Math.min(46, (272 - (openPoll.options.length - 1) * 4) / openPoll.options.length)}px))`,
        }}>
          {openPoll.options.map((option, index) => {
            const tally = openPoll.tally?.options.find((item) => item.index === option.index);
            const votes = tally?.votes ?? 0;
            const percent = tally?.percent ?? 0;
            return <article className="cinema-result-row cinema-poll-result-row" key={option.index} data-testid="cinema-poll-tally-row" data-option-index={index} data-count={votes}>
              <b className="cinema-result-rank" aria-label={`Lựa chọn ${index + 1}`}>{index + 1}</b>
              <span className="cinema-result-name">{normalizeCinemaText(measuredCinemaNameplateText(option.label, 220, 26))}</span>
              <div className="cinema-result-bar" data-testid="cinema-poll-tally-bar"><i style={{ width: `${percent}%` }} /></div>
              <small data-testid="cinema-poll-tally-votes" data-count={votes}>{votes.toLocaleString('vi-VN')} <b>({percent}%)</b></small>
            </article>;
          })}
        </div>}
        {openPoll && <footer className="cinema-poll-result-footer" data-testid="cinema-poll-result-footer">
          {normalizeCinemaText(`${(openPoll.tally?.validVotes ?? 0) + pollOtherVotes} người bình chọn · `)}
          <span data-testid="cinema-poll-tally-other" data-count={pollOtherVotes}>{normalizeCinemaText(`Khác ${pollOtherVotes} (${openPoll.tally?.otherPercent ?? 0}%)`)}</span>
        </footer>}
        <span className="cinema-poll-timer" data-testid="cinema-poll-timer">{normalizeCinemaText(pollTimer)}</span>
      </> : <>
        <div className="cinema-poll-compact-head">
          <b className="cinema-poll-heading" data-testid="cinema-poll-heading">{pollResult ? 'KẾT QUẢ' : 'BÌNH CHỌN'}</b>
          <span className="cinema-poll-question" data-testid="cinema-poll-question">{normalizeCinemaText(measuredCinemaNameplateText(pollResult?.title ?? openPoll?.title ?? CINEMA_COPY.pollQuestion, 590, 26))}</span>
          {pollResult
            ? <span className="cinema-poll-compact-total" data-testid="cinema-poll-compact-total">{normalizeCinemaText(`${(pollResult.validVotes + pollResult.otherCount).toLocaleString('vi-VN')} phiếu`)}</span>
            : <span className="cinema-poll-timer" data-testid="cinema-poll-timer">{normalizeCinemaText(pollTimer)}</span>}
        </div>
        {compactPollOptions.length > 0 && <div className="cinema-poll-compact-options" data-testid="cinema-poll-compact-options"
          style={{ gridTemplateColumns: `repeat(${compactPollOptions.length > 4 ? 3 : compactPollOptions.length}, minmax(0, 1fr))` }}>
          {compactPollOptions.map((option) => <span className={`cinema-poll-compact-option ${option.lead ? 'is-lead' : ''}`} key={option.index}
            data-testid="cinema-poll-compact-option" data-option-index={option.index} data-count={option.votes}>
            <b aria-label={pollResult ? `Hạng ${option.badge}` : `Lựa chọn ${option.badge}`}>{option.badge}</b>
            <span>{normalizeCinemaText(option.label)}</span>
            <i>{option.percent}%</i>
          </span>)}
        </div>}
      </>}
    </div>
    {audioButton}
    </div>
  </>;
  if (isEnded) return <>
    {retainedPlayer}
    <div className="cinema-screen-ended" data-layer="9" data-testid="cinema-screen-ended">
    <span className="cinema-result-kicker">{normalizeCinemaText(CINEMA_COPY.endedKicker)}</span>
    <b>{normalizeCinemaText(CINEMA_COPY.endedHeading)}</b>
    <small>{normalizeCinemaText(CINEMA_COPY.endedThanks)}</small>
    </div>
  </>;
  return <>
    {retainedPlayer}
    <div className={`cinema-screen-waiting ${hasWaitingImage ? 'has-waiting-image' : ''}`} data-layer="9" data-testid="cinema-screen-waiting">
    {hasWaitingImage && !videoElement && <img src={hasWaitingImage} alt="" aria-hidden="true" />}
    <span className="cinema-screen-waiting-status">{normalizeCinemaText(videoError || media.state === 'ERROR' ? CINEMA_COPY.waitingRetry : isScheduled ? CINEMA_COPY.scheduled : CINEMA_COPY.waiting)}</span>
    {audioButton}
    </div>
  </>;
}

export function CinemaStage({ state, clockOffsetMs = 0, mcVoiceActive = false, snapshotSource = 'UNKNOWN' }: { state: CinemaStateResponse; clockOffsetMs?: number; mcVoiceActive?: boolean; snapshotSource?: 'UNKNOWN' | 'GET' | 'WS' }) {
  const lighting = state.cinema.lighting;
  const poll = state.cinema.poll;
  const pollResult = poll.state === 'RESULT' ? poll : null;
  const rememberedVideoPollQuestionId = useRef<string | null>(null);
  const previousOpenPoll = useRef<{ questionId: string; videoActive: boolean } | null>(null);
  const mediaState = state.cinema.media.state;
  const videoActive = mediaState === 'LOADING' || mediaState === 'PLAYING';
  const videoWasActiveAtClose = pollResult !== null
    && previousOpenPoll.current?.questionId === pollResult.questionId
    && previousOpenPoll.current.videoActive;
  if (poll.state === 'OPEN') {
    previousOpenPoll.current = { questionId: poll.questionId, videoActive };
    rememberedVideoPollQuestionId.current = null;
  } else {
    previousOpenPoll.current = null;
    if (poll.state === 'IDLE') rememberedVideoPollQuestionId.current = null;
  }
  if (pollResult && (videoActive || videoWasActiveAtClose)) {
    rememberedVideoPollQuestionId.current = pollResult.questionId;
  }
  const pollQuestionId = poll.state === 'OPEN' || poll.state === 'RESULT' ? poll.questionId : null;
  const pollClockActive = poll.state === 'OPEN' || poll.state === 'RESULT';
  const [clientNowMs, setClientNowMs] = useState(() => Date.now());
  const hype = state.cinema.hype;
  useEffect(() => {
    if (!pollClockActive) return;
    const updateNow = () => setClientNowMs(Date.now());
    updateNow();
    const timer = window.setInterval(updateNow, 1_000);
    return () => window.clearInterval(timer);
  }, [pollClockActive, pollQuestionId]);
  const search = new URLSearchParams(window.location.search);
  const phase = search.get('phase');
  const lightFxEnabled = search.get('fx') !== 'static' && search.get('fx') !== 'off' && search.get('effects') !== '0';
  const resolvedViewState = resolveCinemaViewState({
    phase,
    pollState: poll.state,
    pollDisplay: poll.state === 'OPEN' ? poll.display : '',
    lighting,
    mediaState,
    pollQuestionId: pollResult?.questionId,
    pollClosedAtMs: pollResult?.closedAtMs,
    rememberedVideoPollQuestionId: rememberedVideoPollQuestionId.current,
    nowMs: clientNowMs + clockOffsetMs,
  });
  const pausedRemoteWithoutPoll = state.cinema.media.state === 'PAUSED'
    && (state.cinema.media.kind === 'YOUTUBE' || state.cinema.media.kind === 'DRIVE')
    && poll.state !== 'OPEN' && poll.state !== 'RESULT';
  const viewState: CinemaViewState = pausedRemoteWithoutPoll ? 'IDLE' : resolvedViewState;
  const houseLights = resolveHouseLights(state.cinema.fx, viewState === 'POLLC' ? 'POLL' : viewState);
  const floorSweepWaiting = viewState === 'IDLE' && poll.state === 'IDLE'
    && ['EMPTY', 'READY', 'ERROR'].includes(state.cinema.media.state);
  const spillRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stageFxStyle = {
    '--house-dim': houseLights.dimOpacity,
    '--house-ms': `${houseLights.transitionMs}ms`,
    '--cinema-logo-mask': 'url("/assets/cinema-ffa/logo-ffa-tach-nen.png")',
  } as CSSProperties;
  return <div
    ref={stageRef}
    className="cinema-stage"
    data-testid="cinema-stage"
    data-lighting={lighting}
    data-state={viewState}
    data-media-state={state.cinema.media.state}
    data-media-id={state.cinema.media.mediaId ?? ''}
    data-cinema-snapshot-source={snapshotSource}
    data-lights={houseLights.lightsOn ? 'on' : 'off'}
    data-spill={state.cinema.fx.videoSpillEnabled && state.cinema.media.kind === 'LOCAL' && !houseLights.lightsOn ? 'on' : 'off'}
    data-sparkle={state.cinema.fx.sparkleEnabled && houseLights.lightsOn ? 'on' : 'off'}
    data-light-fx={lightFxEnabled ? 'on' : 'off'}
    data-hype={hype?.enabled ? 'on' : undefined}
    style={{ ...stageFxStyle, ...CINEMA_SCREEN_MEDIA_CSS }}
  >
    <CinemaTheaterBackground imageUrl={CINEMA_A01_ASSET} />
    <CinemaHallLightBoosts />
    <i className="cinema-floor-edge-mask" data-layer="4" data-testid="cinema-floor-edge-mask" aria-hidden="true" />
    <div className="cinema-screen-surface" data-layer="4" data-testid="cinema-screen-surface"><CinemaScreen state={state} viewState={viewState} phase={phase} clockOffsetMs={clockOffsetMs} nowMs={clientNowMs} spillRef={spillRef} mcVisible={state.cinema.mc.visible} mcVoiceActive={mcVoiceActive} /></div>
    <i className="cinema-under-screen" data-layer="4" data-testid="cinema-under-screen" aria-hidden="true" />
    <div className="cinema-logo" data-layer="3" data-testid="cinema-logo"><img src={CINEMA_LOGO_ASSET} alt="FREE FIRE AWARDS" /></div>
    <CinemaFloor />
    <div className="cinema-floor-reflection" aria-hidden="true"><Audience snapshot={state.cinema} reflection /></div>
    <CinemaHypeAudienceLayers snapshot={state.cinema} hype={hype} clockOffsetMs={clockOffsetMs} lightFxEnabled={lightFxEnabled}
      mediaPlaying={state.cinema.media.state === 'PLAYING'}
      collisionVersion={`${state.cinema.mc.visible}:${viewState}:${state.cinema.poll.state}`} stageRef={stageRef} snapshotSource={snapshotSource} />
    <div className="cinema-lighting" data-layer="7" data-testid="cinema-lighting" aria-hidden="true"><i /><i /><i /><i /></div>
    <CinemaFloorLine />
    <CinemaSilk />
    <CinemaSilkLightBoosts />
    <CinemaFxLayer dimOpacity={houseLights.dimOpacity} transitionMs={houseLights.transitionMs} lightsOn={houseLights.lightsOn}
      sparkleEnabled={state.cinema.fx.sparkleEnabled} waiting={floorSweepWaiting} videoSpillEnabled={state.cinema.fx.videoSpillEnabled} spillRef={spillRef} />
    <CinemaMc snapshot={state.cinema} viewState={viewState} />
    <div className="cinema-cue-layer" data-layer="12" aria-hidden="true" />
  </div>;
}
