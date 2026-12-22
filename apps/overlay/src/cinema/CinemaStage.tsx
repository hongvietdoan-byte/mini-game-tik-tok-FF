import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { CinemaSnapshot, CinemaStatePushPayload, CinemaStateView } from '@quiz/contracts';
import { resolveHouseLights } from '@quiz/cinema-core';
import { useTheme } from '../theme';
import {
  cinemaAudienceLayout,
  cinemaStickExposedHeight,
  measuredCinemaNameplateText,
  renderCinemaChair,
  renderCinemaChibi,
  type CinemaAudiencePosition,
} from './cinemaAudience';
import { calculateCinemaResult, CINEMA_COPY, normalizeCinemaText } from './cinemaText';
import { shouldPlayCinemaBackgroundVideo } from './cinemaBackground';
import { cinemaPollTimerText } from './cinemaPollTimer';
import { CinemaFxLayer } from './CinemaFxLayer';
import { CinemaMc } from './CinemaMc';
import { CinemaYoutubePlayer } from './CinemaYoutubePlayer';
import { CINEMA_SCREEN_MEDIA_CSS } from './cinemaMediaBox';
import { CinemaPushRevisionGate, shouldAcceptCinemaHttpPoll } from './cinemaRevision';
import { resolveCinemaViewState, shouldRenderCinemaResult, shouldUseCinemaResultPreview, type CinemaScreenViewState } from './cinemaViewState';
import { cinemaEnterDelays } from './cinemaEnter';
import { cinemaHypeHintText, resolveCinemaHypeBarView, resolveCinemaHypeMotion, resolvePersonHype, type CinemaHypeState, type CinemaPersonHype } from './cinemaHype';
import { ledFrame, nextCinemaLedBoundary } from './ledShow';
import './cinema.css';

export type CinemaStateResponse = Omit<CinemaStateView, 'cinema'> & {
  cinema: Omit<CinemaStateView['cinema'], 'hype'> & { hype?: CinemaHypeState };
  revision: number;
  serverTimeMs: number;
};

export function useCinemaState(enabled: boolean, pushed: CinemaStatePushPayload | null, socketConnected: boolean, forceHttpPoll = false) {
  const [state, setState] = useState<CinemaStateResponse | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const revisionGate = useRef(new CinemaPushRevisionGate());
  useEffect(() => {
    if (!enabled) {
      revisionGate.current.reset();
      setState(null);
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
        setClockOffsetMs(next.serverTimeMs - Date.now());
      }
    }
    const refresh = async () => {
      if (refreshing) return;
      refreshing = true;
      try {
        const response = await fetch('/api/cinema/state', { cache: 'no-store', signal: AbortSignal.timeout(3_000) });
        if (!response.ok) return;
        const next = await response.json() as CinemaStateResponse;
        if (!next || !['QUIZ', 'CINEMA'].includes(next.appMode) || !Number.isFinite(next.serverTimeMs)
          || !next.cinema || !next.cinema.media) return;
        if (shouldAcceptCinemaHttpPoll(active, next.revision)) {
          setState(next);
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
  return { state, clockOffsetMs };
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

function setDanceIterations(animation: Animation | null, iterations: number) {
  animation?.effect?.updateTiming({ iterations, fill: 'both' });
}

function cancelPersonDance(entry: PersonDanceAnimations | null) {
  if (!entry) return;
  entry.hop.cancel();
  entry.tilt.cancel();
  entry.nameHop?.cancel();
}

function HypePerson({ item, person, partyActive, motionEnabled, clockOffsetMs, stageRef }: {
  item: CinemaAudiencePosition;
  person: CinemaPersonHype;
  partyActive: boolean;
  motionEnabled: boolean;
  clockOffsetMs: number;
  stageRef: RefObject<HTMLDivElement | null>;
}) {
  const [rendered, setRendered] = useState<Awaited<ReturnType<typeof renderCinemaChibi>>>(null);
  const [settled, setSettled] = useState(false);
  const [stickPhase, setStickPhase] = useState<'off' | 'enter' | 'shown' | 'exit'>(() => person.light ? 'enter' : 'off');
  const [danceClipActive, setDanceClipActive] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const danceRef = useRef<PersonDanceAnimations | null>(null);
  const desiredRef = useRef({ dance: person.dance, motionEnabled, startDelayMs: partyActive ? 55 * item.seat.column : 0 });
  const reconcileRef = useRef<(() => void) | null>(null);
  desiredRef.current = { dance: person.dance, motionEnabled, startDelayMs: partyActive ? 55 * item.seat.column : 0 };
  useEffect(() => {
    let active = true;
    void renderCinemaChibi(item).then((next) => {
      if (!active) return;
      setRendered(next);
      setSettled(true);
    });
    return () => { active = false; };
  }, [item.chairHeight, item.chairWidth, item.depth, item.headTop, item.headWidth, item.occupant,
    item.seat.footY, item.seat.scale, item.seat.seatId, item.seat.x, item.spriteSrc]);
  useEffect(() => {
    if (person.light) {
      setStickPhase((current) => current === 'off' || current === 'exit' ? 'enter' : current);
      return;
    }
    setStickPhase((current) => current === 'off' || current === 'exit' ? current : 'exit');
  }, [person.light]);
  useEffect(() => {
    if (stickPhase !== 'enter' && stickPhase !== 'exit') return;
    const timer = window.setTimeout(() => {
      setStickPhase((current) => current === stickPhase
        ? (stickPhase === 'enter' ? 'shown' : 'off')
        : current);
    }, stickPhase === 'enter' ? 250 : 300);
    return () => window.clearTimeout(timer);
  }, [stickPhase]);

  const personKey = cinemaPersonKey(item);
  const hopHeight = rendered?.height ?? item.headHeight ?? item.headWidth ?? item.chairWidth * 0.72;
  const hop = Math.max(1, hopHeight * 0.13);
  const stickVisible = stickPhase !== 'off';
  const stickWasVisibleRef = useRef(false);
  useLayoutEffect(() => {
    const stick = frameRef.current?.querySelector<HTMLElement>('.cinema-hype-light-stick');
    if (stickVisible && !stickWasVisibleRef.current && stick) {
      const phaseMs = (Date.now() + clockOffsetMs) % 1_200;
      stick.style.setProperty('--hype-swing-delay', `${-phaseMs}ms`);
      stick.style.setProperty('--hype-stick-wave-phase', `${phaseMs}ms`);
    }
    stickWasVisibleRef.current = stickVisible && Boolean(stick);
  }, [clockOffsetMs, settled, stickVisible]);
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
        const startTime = replacementStartTime ?? Number(document.timeline.currentTime ?? performance.now()) + desired.startDelayMs;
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
  useLayoutEffect(() => { reconcileRef.current?.(); }, [hop, motionEnabled, person.dance, rendered]);

  if (!item.occupant || (!rendered && !settled)) return null;
  const fallbackWidth = item.headWidth ?? item.chairWidth * 0.68;
  const fallbackHeight = Math.round(item.chairWidth * 0.72);
  const frameLeft = rendered?.left ?? item.headLeft ?? item.seat.x - fallbackWidth / 2;
  const frameTop = rendered?.top ?? item.headTop ?? item.chairTop - fallbackHeight;
  const frameWidth = rendered?.width ?? fallbackWidth;
  const frameHeight = rendered?.height ?? fallbackHeight;
  const headLeft = item.headLeft ?? frameLeft;
  const headTop = item.headTop ?? frameTop;
  const headWidth = item.headWidth ?? frameWidth;
  const headHeight = item.headHeight ?? headWidth;
  const side = item.seat.row % 2 === 1 ? -1 : 1;
  const pivotX = headLeft + headWidth / 2;
  const pivotY = item.chairTop + headHeight * 0.45;
  const stickAnchorX = headLeft + headWidth * (0.5 + side * 0.28);
  const stickAnchorY = headTop + headHeight * 0.42;
  const blur = headWidth * 0.1;
  const stickWidth = Math.max(8, headWidth * 0.12);
  const hopAllowance = hopHeight * 0.13;
  const stickTop = Math.max(994, item.seat.row === 1 ? 987 + blur + hopAllowance + 1 : 0,
    Math.min(headTop - headHeight * 0.4, item.nameplateTop - headHeight * 0.2));
  const stickHeight = Math.max(1, stickAnchorY - stickTop);
  const angles = [side * 10 - 5, side * 10 + 5].map((degrees) => degrees * Math.PI / 180);
  const leftReach = Math.max(...angles.map((angle) => Math.max(0, -Math.sin(angle) * stickHeight) + Math.cos(angle) * stickWidth / 2 + blur));
  const rightReach = Math.max(...angles.map((angle) => Math.max(0, Math.sin(angle) * stickHeight) + Math.cos(angle) * stickWidth / 2 + blur));
  const minimumPivotX = item.chairLeft + leftReach;
  const maximumPivotX = item.chairLeft + item.chairWidth - rightReach;
  const stickPivotX = minimumPivotX <= maximumPivotX
    ? Math.max(minimumPivotX, Math.min(maximumPivotX, stickAnchorX))
    : item.chairLeft + item.chairWidth / 2;
  const stickGroup = (item.seat.row + item.seat.column) % 2 === 0 ? 'a' : 'b';
  const stickExposedHeight = rendered ? cinemaStickExposedHeight(rendered, stickPivotX, stickTop, stickHeight) : 0;
  const frameDance = person.dance && motionEnabled;
  const clipTop = Math.max(0, Math.min(frameHeight, item.chairTop - frameTop));
  const clipLeft = Math.max(0, Math.min(frameWidth, item.chairLeft + item.chairWidth * 0.14 - frameLeft));
  const clipRight = Math.max(clipLeft, Math.min(frameWidth, item.chairLeft + item.chairWidth * 0.86 - frameLeft));
  const bodyClipPath = danceClipActive
    ? `polygon(0 0, 100% 0, 100% ${clipTop}px, ${clipRight}px ${clipTop}px, ${clipRight}px 100%, ${clipLeft}px 100%, ${clipLeft}px ${clipTop}px, 0 ${clipTop}px)`
    : undefined;
  const style = {
    left: `${frameLeft}px`, top: `${frameTop}px`, width: `${frameWidth}px`, height: `${frameHeight}px`,
    transformOrigin: `${((pivotX - frameLeft) / Math.max(1, frameWidth)) * 100}% ${((pivotY - frameTop) / Math.max(1, frameHeight)) * 100}%`,
  } as CSSProperties;
  return <div ref={frameRef} className={`cinema-hype-person${frameDance ? ' cinema-hype-dancer' : ''}`}
    data-testid="cinema-audience-slot" data-player-id={item.playerId ?? ''} data-seat-id={item.seat.seatId}
    data-person-key={personKey} data-sprite-id={item.spriteId ?? ''} data-rank={item.rank ?? ''}
    data-row={item.seat.row} data-column={item.seat.column} data-hype-dance={person.dance ? 'on' : 'off'}
    data-head-left={headLeft} data-head-top={headTop} data-head-width={headWidth} data-head-height={headHeight}
    data-nameplate-top={item.nameplateTop} data-body-height={frameHeight} data-pivot-x={pivotX} data-pivot-y={pivotY} aria-hidden="true" style={style}>
    {stickVisible && <i className="cinema-hype-light-stick" data-testid="cinema-hype-light-stick"
      data-player-id={item.playerId ?? ''} data-seat-id={item.seat.seatId} data-row={item.seat.row} data-column={item.seat.column}
      data-led-group={stickGroup} data-hype-stick-state={stickPhase} data-hype-animated={motionEnabled ? 'true' : 'false'}
      data-hype-glow-alpha="0.55" data-stick-top={stickTop} data-stick-height={stickHeight} data-stick-pivot-x={stickPivotX}
      data-stick-pivot-y={stickAnchorY} data-stick-width={stickWidth} data-stick-side={side} data-stick-exposed-height={stickExposedHeight} aria-hidden="true"
      style={{ left: `${stickPivotX - frameLeft - stickWidth / 2}px`, top: `${stickTop - frameTop}px`, width: `${stickWidth}px`, height: `${stickHeight}px`,
        '--hype-stick-color': '#ff2f9a', '--hype-stick-blur': `${blur}px`,
        '--hype-column-delay': `${120 * item.seat.column}ms`, '--hype-stick-angle': `${side * 10}deg`,
      } as CSSProperties}><b aria-hidden="true" /></i>}
    {rendered ? <img className="cinema-occupant cinema-person-head" data-testid="cinema-person-head" data-seat-id={item.seat.seatId} src={rendered.dataUrl} alt="" data-enter=""
      style={{ left: 0, top: 0, width: '100%', height: '100%', clipPath: bodyClipPath, animationDelay: `${person.enterDelayMs ?? 0}ms` }} />
      : <div className="cinema-occupant cinema-person-head" data-testid="cinema-person-head" data-seat-id={item.seat.seatId} style={{ left: 0, top: 0, width: '100%', height: '100%', clipPath: bodyClipPath }}>
        <i className="cinema-head-fallback" data-testid="cinema-head-fallback" aria-hidden="true" />
      </div>}
  </div>;
}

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

function AudienceView({ snapshot, reflection = false, personByKey, motionEnabled = false, partyActive = false, clockOffsetMs = 0, stageRef }: {
  snapshot: Pick<CinemaSnapshot, 'audience'>;
  reflection?: boolean;
  personByKey?: ReadonlyMap<string, CinemaPersonHype>;
  motionEnabled?: boolean;
  partyActive?: boolean;
  clockOffsetMs?: number;
  motionKey?: string;
  stageRef?: RefObject<HTMLDivElement | null>;
}) {
  const layout = useMemo(() => cinemaAudienceLayout(snapshot.audience.slots), [snapshot.audience.slots]);
  const rows = [...new Set(layout.map((item) => item.seat.row))];
  const renderHeads = (items: CinemaAudiencePosition[]) => <>
    {items.filter((item) => item.occupant).map((item) => {
      if (reflection) return <SeatHead key={`head-${item.seat.seatId}`} item={item} reflection={reflection} />;
      const personKey = cinemaPersonKey(item);
      return <HypePerson key={personKey} item={item} person={personByKey?.get(personKey) ?? { dance: false, light: false }}
        partyActive={partyActive} motionEnabled={motionEnabled} clockOffsetMs={clockOffsetMs} stageRef={stageRef!} />;
    })}
  </>;
  return <section className={`cinema-audience ${reflection ? 'cinema-audience-reflection-source' : ''}`} data-layer="7" data-testid={reflection ? undefined : 'cinema-audience'} aria-label={reflection ? undefined : normalizeCinemaText(CINEMA_COPY.audienceLabel)} aria-hidden={reflection || undefined}>
    {rows.map((row) => {
      const items = layout.filter((item) => item.seat.row === row);
      const footY = items[0]!.seat.footY;
      const nextFootY = layout.find((item) => item.seat.row === row + 1)?.seat.footY ?? 1920;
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

function syncAnimationClocks(source: Element, target: Element) {
  const sync = () => {
    const sourceAnimations = source.getAnimations();
    const targetAnimations = target.getAnimations();
    sourceAnimations.forEach((animation, index) => {
      const mirrored = targetAnimations[index];
      if (!mirrored) return;
      if (animation.startTime !== null) mirrored.startTime = animation.startTime;
      else if (animation.currentTime !== null) mirrored.currentTime = animation.currentTime;
    });
  };
  sync();
  requestAnimationFrame(sync);
  requestAnimationFrame(() => requestAnimationFrame(sync));
}

function replaceMirroredFrameAnimations(source: Element, target: HTMLElement) {
  for (const animation of target.getAnimations()) animation.cancel();
  for (const animation of source.getAnimations()) {
    const effect = animation.effect as KeyframeEffect | null;
    if (!effect) continue;
    const mirrored = target.animate(effect.getKeyframes(), effect.getTiming());
    mirrored.startTime = animation.startTime;
  }
}

function CinemaHypeLitSticks({ snapshot, motionKey, stageRef }: {
  snapshot: Pick<CinemaSnapshot, 'audience'>;
  motionKey: string;
  stageRef: RefObject<HTMLDivElement | null>;
}) {
  const layerRef = useRef<HTMLElement>(null);
  const audienceKey = snapshot.audience.slots.map((slot) => `${slot.slotId}:${slot.playerId}:${slot.spriteId}`).join('|');
  useLayoutEffect(() => {
    const stage = stageRef.current;
    const layer = layerRef.current;
    const audience = stage?.querySelector<HTMLElement>('.cinema-audience:not(.cinema-audience-reflection-source)');
    if (!stage || !layer || !audience) return;
    const mirrors = new Map<string, { frame: HTMLElement; stick: HTMLElement; signature: string }>();
    const attributeNames = ['data-player-id', 'data-seat-id', 'data-row', 'data-column', 'data-led-group',
      'data-hype-stick-state', 'data-hype-animated', 'data-hype-glow-alpha', 'data-stick-top', 'data-stick-height',
      'data-stick-pivot-x', 'data-stick-pivot-y', 'data-stick-width', 'data-stick-side', 'data-stick-exposed-height'] as const;
    const signatureFor = (frame: HTMLElement, stick: HTMLElement) => [
      frame.style.cssText, frame.className, frame.dataset.hypeDance, frame.dataset.playerId, frame.dataset.seatId,
      stick.style.cssText, ...attributeNames.map((name) => stick.getAttribute(name) ?? ''),
    ].join('\u001f');
    const copySourceState = (sourceFrame: HTMLElement, sourceStick: HTMLElement, mirror: { frame: HTMLElement; stick: HTMLElement }) => {
      mirror.frame.style.cssText = sourceFrame.style.cssText;
      mirror.frame.style.position = 'absolute';
      mirror.frame.style.zIndex = String(Math.max(1, Number(sourceFrame.dataset.row) || 1));
      mirror.frame.dataset.row = sourceFrame.dataset.row ?? '';
      mirror.frame.dataset.playerId = sourceFrame.dataset.playerId ?? '';
      mirror.frame.dataset.seatId = sourceFrame.dataset.seatId ?? '';
      mirror.frame.dataset.personKey = sourceFrame.dataset.personKey ?? '';
      mirror.frame.dataset.hypeDance = sourceFrame.dataset.hypeDance ?? 'off';
      mirror.stick.className = 'cinema-hype-lit-stick';
      mirror.stick.style.cssText = sourceStick.style.cssText;
      const exposedHeight = Math.max(0, Number(sourceStick.dataset.stickExposedHeight) || 0);
      const blur = Number.parseFloat(getComputedStyle(sourceStick).getPropertyValue('--hype-stick-blur')) || 0;
      const bleed = Math.max(2, Math.ceil(blur * 2 + 3));
      mirror.stick.style.clipPath = `inset(-${bleed}px -${bleed}px calc(100% - ${exposedHeight}px) -${bleed}px)`;
      mirror.stick.style.removeProperty('mask-image');
      mirror.stick.style.removeProperty('mask-size');
      mirror.stick.style.removeProperty('mask-repeat');
      for (const name of attributeNames) {
        const value = sourceStick.getAttribute(name);
        if (value === null) mirror.stick.removeAttribute(name);
        else mirror.stick.setAttribute(name, value);
      }
      mirror.stick.removeAttribute('data-testid');
      mirror.stick.setAttribute('aria-hidden', 'true');
    };
    const sync = () => {
      const liveKeys = new Set<string>();
      const sourceSticks = audience.querySelectorAll<HTMLElement>('.cinema-hype-person > .cinema-hype-light-stick');
      for (const sourceStick of sourceSticks) {
        const sourceFrame = sourceStick.closest<HTMLElement>('.cinema-hype-person');
        if (!sourceFrame) continue;
        const playerId = sourceStick.dataset.playerId || `seat:${sourceStick.dataset.seatId ?? ''}`;
        const seatId = sourceStick.dataset.seatId ?? '';
        const key = `${playerId}::${seatId}`;
        liveKeys.add(key);
        const signature = signatureFor(sourceFrame, sourceStick);
        let mirror = mirrors.get(key);
        if (!mirror) {
          const frame = document.createElement('div');
          frame.className = 'cinema-hype-lit-person';
          const stick = sourceStick.cloneNode(true) as HTMLElement;
          stick.className = 'cinema-hype-lit-stick';
          stick.removeAttribute('data-testid');
          frame.append(stick);
          layer.append(frame);
          mirror = { frame, stick, signature: '' };
          mirrors.set(key, mirror);
        }
        if (mirror.signature === signature) continue;
        copySourceState(sourceFrame, sourceStick, mirror);
        replaceMirroredFrameAnimations(sourceFrame, mirror.frame);
        const sourceCore = sourceStick.querySelector('b');
        const mirroredCore = mirror.stick.querySelector('b');
        if (sourceCore && mirroredCore) syncAnimationClocks(sourceCore, mirroredCore);
        syncAnimationClocks(sourceStick, mirror.stick);
        mirror.signature = signature;
      }
      for (const [key, mirror] of mirrors) {
        if (liveKeys.has(key)) continue;
        for (const animation of mirror.frame.getAnimations()) animation.cancel();
        mirror.frame.remove();
        mirrors.delete(key);
      }
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(audience, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['class', 'style', 'data-player-id', 'data-seat-id', 'data-row', 'data-hype-dance', 'data-hype-stick-state',
        'data-hype-animated', 'data-stick-exposed-height', 'data-hype-glow-alpha', 'data-stick-top', 'data-stick-height',
        'data-stick-pivot-x', 'data-stick-pivot-y', 'data-stick-width', 'data-stick-side', 'data-led-group'] });
    return () => {
      observer.disconnect();
      for (const mirror of mirrors.values()) {
        for (const animation of mirror.frame.getAnimations()) animation.cancel();
        mirror.frame.remove();
      }
      mirrors.clear();
    };
  }, [audienceKey, motionKey, stageRef]);
  return <section ref={layerRef} className="cinema-hype-lit-sticks" data-layer="8" data-testid="cinema-hype-lit-sticks" aria-hidden="true" />;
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

function CinemaHypeAudienceLayers({ snapshot, hype, clockOffsetMs, lightFxEnabled, collisionVersion, stageRef, mediaPlaying }: {
  snapshot: Pick<CinemaSnapshot, 'audience' | 'likeRules'>;
  hype?: CinemaHypeState;
  clockOffsetMs: number;
  lightFxEnabled: boolean;
  collisionVersion: string;
  stageRef: RefObject<HTMLDivElement | null>;
  mediaPlaying: boolean;
}) {
  const [hypeNowMs, setHypeNowMs] = useState(() => Date.now() + clockOffsetMs);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const clockOffsetRef = useRef(clockOffsetMs);
  clockOffsetRef.current = clockOffsetMs;
  const serverNowMs = hypeNowMs;
  const resolvedMotion = useMemo(() => resolveCinemaHypeMotion(hype, serverNowMs), [hype, serverNowMs]);
  const nextExpiryMs = hype?.enabled ? resolvedMotion.nextExpiryMs : null;
  const partyActive = resolvedMotion.partyActive;
  const enterDelayByKeyRef = useRef<ReadonlyMap<string, number>>(new Map());
  const personByKey = useMemo(() => {
    const people = new Map<string, CinemaPersonHype>();
    const enterDelays = cinemaEnterDelays(enterDelayByKeyRef.current,
      cinemaAudienceLayout(snapshot.audience.slots).filter((item) => item.occupant).map(cinemaPersonKey));
    enterDelayByKeyRef.current = enterDelays;
    for (const item of cinemaAudienceLayout(snapshot.audience.slots)) {
      if (!item.occupant) continue;
      const actions = item.playerId ? resolvedMotion.byPlayer.get(item.playerId) ?? [] : [];
      const key = cinemaPersonKey(item);
      people.set(key, { ...resolvePersonHype(actions, partyActive, item.seat, serverNowMs), enterDelayMs: enterDelays.get(key) ?? 0 });
    }
    return people;
  }, [hypeNowMs, partyActive, resolvedMotion.byPlayer, snapshot.audience.slots]);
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
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || !hype?.enabled || !motionEnabled || !hasLight) {
      if (stage) {
        delete stage.dataset.hypeLedMode;
        delete stage.dataset.hypeLedBeat;
        delete stage.dataset.hypeLedBright;
        stage.style.removeProperty('--hype-led-a');
        stage.style.removeProperty('--hype-led-b');
        stage.style.removeProperty('--hype-wave-phase');
      }
      return;
    }
    let timer = 0;
    let active = true;
    let previousMode: string | null = null;
    const update = () => {
      if (!active) return;
      const now = Date.now() + clockOffsetRef.current;
      const frame = ledFrame(now);
      const beat = Math.floor(now / 600);
      if (previousMode !== frame.mode) {
        if (frame.mode === 'wave') {
          const phase = `${now % 1_200}ms`;
          stage.style.setProperty('--hype-wave-phase', phase);
          for (const stick of stage.querySelectorAll<HTMLElement>('.cinema-hype-light-stick, .cinema-hype-lit-stick'))
            stick.style.setProperty('--hype-stick-wave-phase', phase);
        }
        previousMode = frame.mode;
      }
      stage.dataset.hypeLedMode = frame.mode;
      stage.dataset.hypeLedBeat = String(beat);
      stage.dataset.hypeLedBright = beat % 2 === 0 ? 'high' : 'low';
      stage.style.setProperty('--hype-led-a', frame.colorA);
      stage.style.setProperty('--hype-led-b', frame.colorB);
      timer = window.setTimeout(update, Math.max(1, nextCinemaLedBoundary(now) - now));
    };
    update();
    return () => {
      active = false;
      window.clearTimeout(timer);
      delete stage.dataset.hypeLedMode;
      delete stage.dataset.hypeLedBeat;
      delete stage.dataset.hypeLedBright;
      stage.style.removeProperty('--hype-led-a');
      stage.style.removeProperty('--hype-led-b');
      stage.style.removeProperty('--hype-wave-phase');
    };
  }, [hasLight, hype?.enabled, motionEnabled, stageRef]);
  return <>
    {hype?.enabled && <div className="cinema-hype-party-glow" data-active={partyActive ? 'true' : 'false'} data-testid="cinema-hype-party-glow" aria-hidden="true" />}
    <Audience snapshot={snapshot} personByKey={personByKey} partyActive={partyActive} motionEnabled={motionEnabled}
      clockOffsetMs={clockOffsetMs} motionKey={motionKey} stageRef={stageRef} />
    {hype?.enabled && hasLight && <CinemaHypeLitSticks snapshot={snapshot} motionKey={motionKey} stageRef={stageRef} />}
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
  const driveRetryAttempted = useRef(false);
  const driveRetryAtMs = useRef<number | null>(null);
  const driveRetryCount = useRef(0);
  const driveRetryTimer = useRef<number | null>(null);
  const theme = useTheme();
  const [videoError, setVideoError] = useState(false);
  const [needsAudioGesture, setNeedsAudioGesture] = useState(false);
  const media = state.cinema.media;
  const openPoll = state.cinema.poll.state === 'OPEN' ? state.cinema.poll : null;
  const pollTimer = openPoll
    ? cinemaPollTimerText(openPoll.closesAtMs, nowMs + clockOffsetMs)
    : CINEMA_COPY.pollTimer;
  const pollOtherVotes = openPoll?.tally?.otherCount ?? 0;
  const pollLeader = openPoll ? [...openPoll.options.map((option) => ({
    label: option.label,
    votes: openPoll.tally?.options.find((item) => item.index === option.index)?.votes ?? 0,
  })), { label: 'Khác', votes: pollOtherVotes }].reduce((best, next) => next.votes > best.votes ? next : best) : null;
  const pollLeaderText = openPoll
    ? (openPoll.tally?.validVotes ?? 0) + pollOtherVotes === 0
      ? 'Chưa có phiếu'
      : `Dẫn đầu: ${pollLeader?.label ?? 'Khác'} · ${(pollLeader?.votes ?? 0).toLocaleString('vi-VN')} phiếu`
    : '';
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
  const compactResultLeader = pollResult
    ? [...resultRows.map((row) => ({ name: row.name, votes: row.votes })), { name: 'Khác', votes: pollResult.otherCount }]
      .reduce((best, next) => next.votes > best.votes ? next : best)
    : null;
  const compactResultLeaderText = pollResult
    ? pollResult.validVotes + pollResult.otherCount === 0
      ? 'Chưa có phiếu'
      : `Dẫn đầu: ${compactResultLeader?.name ?? 'Khác'} · ${(compactResultLeader?.votes ?? 0).toLocaleString('vi-VN')} phiếu`
    : pollLeaderText;
  const canShowVideo = viewState === 'PLAYING' || viewState === 'POLLC';
  const retainRemotePlayer = media.kind === 'YOUTUBE' || media.kind === 'DRIVE';
  const globalVideo = viewState === 'POLLC' && !retainRemotePlayer;
  const retainPausedRemotePlayer = media.state === 'PAUSED' && retainRemotePlayer;
  const retainedPlayerHidden = retainPausedRemotePlayer || (!canShowVideo && media.state !== 'LOADING');
  const showPausedRemoteWaitingScreen = viewState === 'POLLC' && retainPausedRemotePlayer;
  const showPausedWaitingScreen = viewState === 'POLLC' && media.state === 'PAUSED';
  const retainedPlayerMuted = (isPlaying || showPausedRemoteWaitingScreen) && retainedPlayerHidden;

  useEffect(() => {
    setVideoError(false);
    setNeedsAudioGesture(false);
    reportedDriveReady.current = false;
    reportedDriveError.current = false;
    driveRetryAttempted.current = false;
    driveRetryAtMs.current = null;
    driveRetryCount.current = 0;
    if (driveRetryTimer.current !== null) window.clearTimeout(driveRetryTimer.current);
    driveRetryTimer.current = null;
    return () => {
      if (driveRetryTimer.current !== null) window.clearTimeout(driveRetryTimer.current);
      driveRetryTimer.current = null;
    };
  }, [media.mediaId]);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    const initial = element.volume;
    const target = (mainVideoVolumePercent / 100) * (mcVoiceActive ? 0.3 : 1);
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
      if (!active || !element.duration || !Number.isFinite(element.duration)) return;
      const currentServerTime = Date.now() + clockOffsetMs;
      const startsAt = media.startsAtServerMs ?? currentServerTime;
      const elapsed = media.state === 'PLAYING' ? Math.max(0, currentServerTime - startsAt) : 0;
      const targetMs = Math.min(media.durationMs ?? Number.MAX_SAFE_INTEGER, media.positionMs + elapsed);
      if (Math.abs(element.currentTime * 1000 - targetMs) > 750) element.currentTime = targetMs / 1000;
      if (isPlaying) {
        if (element.paused) void element.play().catch(async () => {
          if (!active) return;
          element.muted = true;
          try { await element.play(); if (active) setNeedsAudioGesture(true); }
          catch { if (active) setVideoError(true); }
        });
      } else element.pause();
    };
    sync();
    const timer = window.setInterval(sync, 250);
    return () => { active = false; window.clearInterval(timer); };
  }, [source, media.mediaId, media.positionMs, media.durationMs, media.startsAtServerMs, media.state, isPlaying, clockOffsetMs]);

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
  const drivePlayerVisible = Boolean(media.kind === 'DRIVE' && source && !videoError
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
    autoPlay={isPlaying}
    muted={retainedPlayerMuted || needsAudioGesture}
    preload="auto"
    aria-label={normalizeCinemaText(CINEMA_COPY.videoLabel)}
    onLoadedMetadata={media.kind === 'DRIVE' ? (event) => {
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
      if (driveRetryAttempted.current && !event.currentTarget.paused && driveRetryAtMs.current !== null
        && Date.now() - driveRetryAtMs.current >= 15_000) {
        driveRetryAttempted.current = false;
        driveRetryAtMs.current = null;
      }
    } : undefined}
    onError={media.kind === 'DRIVE' ? (event) => {
      const element = event.currentTarget;
      if (!driveRetryAttempted.current && driveRetryCount.current < 5) {
        driveRetryAttempted.current = true;
        driveRetryAtMs.current = Date.now();
        driveRetryCount.current += 1;
        element.load();
        driveRetryTimer.current = window.setTimeout(() => {
          if (video.current !== element) return;
          const serverNow = Date.now() + clockOffsetMs;
          const startsAt = media.startsAtServerMs ?? serverNow;
          const elapsed = media.state === 'PLAYING' ? Math.max(0, serverNow - startsAt) : 0;
          const targetMs = Math.min(media.durationMs ?? Number.MAX_SAFE_INTEGER, media.positionMs + elapsed);
          try { element.currentTime = targetMs / 1_000; } catch { /* Metadata may not be available until the retry completes. */ }
        }, 1_000);
        return;
      }
      if (reportedDriveError.current) return;
      reportedDriveError.current = true;
      void fetch(`/api/cinema/media/${encodeURIComponent(media.mediaId ?? '')}/player-error`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
      }).catch(() => undefined);
      setVideoError(true);
    } : () => setVideoError(true)}
  /> : null;
  const audioButton = needsAudioGesture && <button className="cinema-audio-unlock" type="button" data-testid="cinema-audio-unlock" onClick={() => {
    const element = video.current;
    if (!element) return;
    element.muted = false;
    void element.play().then(() => setNeedsAudioGesture(false)).catch(() => setNeedsAudioGesture(true));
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
        <b className="cinema-result-rank" aria-label={pollResult ? `Lựa chọn ${index + 1}` : `Hạng ${index + 1}`}>{index + 1}</b>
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
    <div className={`cinema-poll-card ${viewState === 'POLLC' ? 'is-compact' : ''} ${openPoll ? 'has-live-tally' : ''}`} data-testid="cinema-poll-card">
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
        <b className="cinema-poll-heading" data-testid="cinema-poll-heading">{pollResult ? 'KẾT QUẢ' : 'BÌNH CHỌN'}</b>
        <span className="cinema-poll-question" data-testid="cinema-poll-question">{normalizeCinemaText(measuredCinemaNameplateText(pollResult?.title ?? openPoll?.title ?? CINEMA_COPY.pollQuestion, 350, 24))}</span>
        {(pollResult || openPoll) && <span className="cinema-poll-compact-leader" data-testid="cinema-poll-compact-leader" title={compactResultLeaderText}>
          {compactResultLeaderText === 'Chưa có phiếu' ? normalizeCinemaText(compactResultLeaderText) : <>
            <span className="cinema-poll-compact-leader-prefix">{'Dẫn đầu:\u00a0'}</span>
            <span className="cinema-poll-compact-leader-name">{normalizeCinemaText(pollResult ? compactResultLeader?.name ?? 'Khác' : pollLeader?.label ?? 'Khác')}</span>
            <span className="cinema-poll-compact-leader-votes" data-testid="cinema-poll-compact-leader-votes">{`\u00a0·\u00a0${(pollResult ? compactResultLeader?.votes ?? 0 : pollLeader?.votes ?? 0).toLocaleString('vi-VN')} phiếu`}</span>
          </>}
        </span>}
        {!pollResult && <span className="cinema-poll-timer" data-testid="cinema-poll-timer">{normalizeCinemaText(pollTimer)}</span>}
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

export function CinemaStage({ state, clockOffsetMs = 0, mcVoiceActive = false }: { state: CinemaStateResponse; clockOffsetMs?: number; mcVoiceActive?: boolean }) {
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
      collisionVersion={`${state.cinema.mc.visible}:${viewState}:${state.cinema.poll.state}`} stageRef={stageRef} />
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
