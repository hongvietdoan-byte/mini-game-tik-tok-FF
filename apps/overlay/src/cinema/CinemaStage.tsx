import { Fragment, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { CinemaCrowdVariant, CinemaSnapshot } from '@quiz/contracts';
import { themeAssetChildUrl, useTheme } from '../theme';
import {
  cinemaAudienceLayout,
  formatCinemaLikeBadge,
  type CinemaAudiencePosition,
} from './cinemaAudience';
import { CINEMA_COPY, normalizeCinemaText } from './cinemaText';
import './cinema.css';

export type CinemaStateResponse = {
  appMode: 'QUIZ' | 'CINEMA';
  modeEpoch: number;
  revision: number;
  cinema: CinemaSnapshot;
  serverTimeMs: number;
};

export function useCinemaState() {
  const [state, setState] = useState<CinemaStateResponse | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      try {
        const crowd = new URLSearchParams(window.location.search).get('crowd');
        const stateUrl = crowd === 'B' || crowd === 'C' ? `/api/cinema/state?crowd=${crowd}` : '/api/cinema/state';
        const response = await fetch(stateUrl, { cache: 'no-store' });
        if (!response.ok) return;
        const next = await response.json() as CinemaStateResponse;
        if (!next || !['QUIZ', 'CINEMA'].includes(next.appMode) || !Number.isFinite(next.serverTimeMs)
          || !next.cinema || !next.cinema.media) return;
        if (active) {
          setState(next);
          setClockOffsetMs(next.serverTimeMs - Date.now());
        }
      } catch { /* Overlay giữ trạng thái gần nhất khi API tạm mất kết nối. */ }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 500);
    return () => { active = false; window.clearInterval(timer); };
  }, []);
  return { state, clockOffsetMs };
}

function safeSpriteUrl(directory: string | undefined, spriteId: string, spriteIds: readonly string[]) {
  if (!directory || !/^[a-zA-Z0-9_-]{1,80}$/u.test(spriteId)) return '';
  const placeholder = /^front-placeholder-(\d{2})$/u.exec(spriteId);
  const mappedId = spriteIds.includes(spriteId)
    ? spriteId
    : placeholder && spriteIds.length ? spriteIds[(Number(placeholder[1]) - 1) % spriteIds.length] : '';
  return mappedId ? themeAssetChildUrl(directory, `${mappedId}.png`) : '';
}

const FRONT_ROW_SPRITES = [
  'chibi-002-a124', 'chibi-010-dasha', 'chibi-016-iris', 'chibi-018-jota',
  'chibi-021-kapella', 'chibi-025-kla', 'chibi-027-laura', 'chibi-036-moco',
  'chibi-042-olivia', 'chibi-046-paloma', 'chibi-049-ryden', 'chibi-057-tatsuya',
] as const;

const CINEMA_DUST_POINTS = [
  [8, 20], [19, 42], [31, 14], [43, 56], [56, 26], [68, 45], [82, 18], [93, 64],
  [13, 77], [27, 89], [39, 71], [52, 95], [63, 80], [76, 92], [88, 73], [5, 53],
  [22, 62], [48, 35], [72, 59], [97, 37],
] as const;

const CINEMA_FLOOR_STARS = [
  [540, 108], [480, 192], [600, 192], [421, 276], [659, 276], [362, 360], [718, 360],
  [303, 444], [777, 444], [244, 528], [836, 528], [185, 612], [895, 612], [126, 696],
  [954, 696], [67, 780], [1013, 780], [8, 864], [1072, 864], [540, 870],
] as const;
const CINEMA_AWARD_POSTER_TOPS = [42, 230, 418, 606, 794] as const;

function CinemaFloor({ effectsEnabled }: { effectsEnabled: boolean }) {
  return <div className="cinema-floor" data-layer="6" data-testid="cinema-floor" aria-hidden="true">
    {effectsEnabled && <div className="cinema-award-dust" data-testid="cinema-award-dust">
      {CINEMA_DUST_POINTS.map(([x, y], index) => <i key={index} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${(index % 7) * -0.7}s`, '--dust-drift': `${(index % 3) + 3}px` } as CSSProperties} />)}
    </div>}
  </div>;
}

function CinemaTierInlay() {
  const rayEnds = [0, 135, 270, 405, 540, 675, 810, 945, 1080];
  return <svg className="cinema-floor-inlay cinema-tier-inlay" viewBox="0 0 1080 1920" preserveAspectRatio="none" aria-hidden="true">
    <g className="cinema-floor-rays">
      {rayEnds.map((end) => <path key={end} data-testid="cinema-floor-ray" d={`M540 900 L${end} 1920`} />)}
    </g>
    <g className="cinema-floor-stars">
      {CINEMA_FLOOR_STARS.map(([x, y], index) => <path key={index} data-testid="cinema-floor-star" transform={`translate(${x} ${y + 900})`} d="M0 -6 1.8 -1.8 6 0 1.8 1.8 0 6 -1.8 1.8 -6 0 -1.8 -1.8Z" />)}
    </g>
  </svg>;
}

function Figure({ item, spriteUrl, frontSpriteUrl }: {
  item: CinemaAudiencePosition;
  spriteUrl: string;
  frontSpriteUrl: string;
}) {
  const [spriteFailed, setSpriteFailed] = useState(false);
  const selectedSpriteUrl = item.frontRow && frontSpriteUrl ? frontSpriteUrl : spriteUrl;
  useEffect(() => setSpriteFailed(false), [selectedSpriteUrl]);
  return <div
    className={`cinema-figure cinema-figure-row-${item.row} cinema-figure-middle${item.frontRow ? ' cinema-figure-front-row' : ''} tone-${item.index % 4}`}
    data-testid="cinema-audience-slot"
    data-slot-id={item.slot.slotId}
    data-player-id={item.slot.playerId ?? item.slot.slotId}
    data-sprite-id={item.spriteId}
    data-rank={item.rank}
    data-row={item.row}
    data-column={item.column}
    data-front-row={item.frontRow ? 'true' : 'false'}
    data-jitter-x={item.jitterX}
    data-jitter-y={item.jitterY}
    data-depth={item.depth}
    style={{ left: `${item.x}px`, top: `${item.y}px`, width: `${item.width}px`, height: `${item.height}px`, zIndex: Math.round(item.y), transform: 'translateX(-50%)', '--cinema-depth': item.depth, '--cinema-shadow-width': `${item.width * 0.7}px`, '--cinema-shadow-height': `${item.width * 0.7 * 0.18}px`, '--cinema-reflection-image': selectedSpriteUrl ? `url("${selectedSpriteUrl}")` : 'none' } as CSSProperties}
  >
    <i className="cinema-contact-shadow" aria-hidden="true" />
    {selectedSpriteUrl && !spriteFailed ? <img src={selectedSpriteUrl} alt="" aria-hidden="true" onError={() => setSpriteFailed(true)} /> : <>
      <i className="cinema-figure-shadow" aria-hidden="true" />
      <i className="cinema-figure-hair" aria-hidden="true" />
      <i className="cinema-figure-head" aria-hidden="true" />
      <i className="cinema-figure-neck" aria-hidden="true" />
      <i className="cinema-figure-body" aria-hidden="true" />
      <i className="cinema-figure-arm cinema-figure-arm-left" aria-hidden="true" />
      <i className="cinema-figure-arm cinema-figure-arm-right" aria-hidden="true" />
      <i className="cinema-figure-leg cinema-figure-leg-left" aria-hidden="true" />
      <i className="cinema-figure-leg cinema-figure-leg-right" aria-hidden="true" />
    </>}
  </div>;
}

const defaultCinemaSilk = '/assets/cinema-ffa/nguon/nen-lua-vang-3840x2160.png';

function Audience({ snapshot, silk }: { snapshot: CinemaSnapshot; silk: string }) {
  const theme = useTheme();
  const spriteIds = theme.cinemaSprites ?? [];
  const queryVariant = new URLSearchParams(window.location.search).get('crowd');
  const variant: CinemaCrowdVariant = queryVariant === 'B' || queryVariant === 'C' ? queryVariant : 'A';
  const showRankOverlay = new URLSearchParams(window.location.search).get('rank') === '1';
  const layout = useMemo(() => cinemaAudienceLayout(snapshot.audience.slots, spriteIds, variant), [snapshot.audience.slots, spriteIds, variant]);
  const tiers = (() => {
    const feetByRow = new Map<number, number>();
    for (const item of layout) feetByRow.set(item.row, item.y + item.height);
    let start = 990;
    return [...feetByRow.keys()].sort((left, right) => right - left).map((row) => {
      const feet = feetByRow.get(row)!;
      const rowItems = layout.filter((item) => item.row === row);
      const minFigureX = Math.min(...rowItems.map((item) => item.x - item.width / 2));
      const maxFigureX = Math.max(...rowItems.map((item) => item.x + item.width / 2));
      const faceHeight = [36, 28, 22, 18][row] ?? 18;
      const left = Math.max(0, minFigureX - 24);
      const right = Math.min(1080, maxFigureX + 24);
      const tier = { row, top: start, height: feet - start, feet, faceHeight, width: right - left, left };
      start = feet;
      return tier;
    });
  })();
  const spriteDirectory = theme.cinemaAssets?.['cinema.chibiBank'];
  const frontRowBank = (theme.cinemaAssets as Record<string, string> | undefined)?.['cinema.frontRowBank'];
  const names = layout.filter((item) => item.nameplate);
  return <section className="cinema-audience" data-layer="7" data-testid="cinema-audience" data-crowd={variant} aria-label={normalizeCinemaText(CINEMA_COPY.audienceLabel)}>
    <div className="cinema-audience-tiers" data-testid="cinema-audience-tiers" aria-hidden="true">
      {tiers.map((tier) => <i key={tier.row} className="cinema-tier" data-testid="cinema-tier" data-row={tier.row}
        style={{ top: `${tier.top}px`, height: `${tier.height}px`, left: `${tier.left}px`, width: `${tier.width}px`, '--cinema-tier-face-height': `${tier.faceHeight}px` } as CSSProperties}>
        <b className="cinema-tier-tread" /><b className="cinema-tier-face" />
      </i>)}
    </div>
    <CinemaTierInlay />
    <div className="cinema-audience-silk" data-testid="cinema-audience-silk" aria-hidden="true" style={{ '--cinema-silk-image': `url("${silk}")` } as CSSProperties}>
      <i className="cinema-audience-silk-left" /><i className="cinema-audience-silk-right" />
    </div>
    {layout.map((item) => {
      const frontIndex = FRONT_ROW_SPRITES.indexOf(item.spriteId as typeof FRONT_ROW_SPRITES[number]);
      const frontSpriteUrl = frontRowBank && frontIndex >= 0
        ? themeAssetChildUrl(frontRowBank, `front-${String(frontIndex + 1).padStart(2, '0')}.png`)
        : '';
      return <Figure key={item.slot.slotId} item={item} spriteUrl={safeSpriteUrl(spriteDirectory, item.spriteId, spriteIds)} frontSpriteUrl={frontSpriteUrl} />;
    })}
    <div className="cinema-nameplates" data-layer="9" data-testid="cinema-nameplates">
      {names.map((item) => <Fragment key={item.slot.slotId}>
        <span data-testid="cinema-nameplate" data-slot-id={item.slot.slotId}
          data-rank={item.rank} data-row={item.row} data-column={item.column} data-max-name-chars={item.nameplateMaxChars}
          className={`cinema-nameplate${item.rank <= 3 ? ' cinema-nameplate-top-three' : ''}`}
          style={{ left: `${item.nameplateLeft}px`, top: `${item.nameplateTop}px`, width: `${item.nameplateWidth}px`, height: `${item.nameplateHeight}px`, fontSize: `${item.nameplateFontSize}px` }}>
          <b>{normalizeCinemaText(item.nameplateText ?? '')}</b>
          <i className="cinema-nameplate-pointer" aria-hidden="true" />
        </span>
        {item.rank <= 3 && <span className="cinema-like-badge" data-testid="cinema-like-badge" data-rank={item.rank} data-row={item.row}
          data-like-count={item.nameplateHearts} aria-label={`${formatCinemaLikeBadge(item.nameplateHearts)} lượt thích`}
          style={{ left: `${item.x}px`, top: `${(item.nameplateTop ?? 0) + (item.nameplateHeight ?? 0) + item.pointerOffset + 4}px`, fontSize: '14px' }}>
          <svg className="cinema-like-badge-heart" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21.35 10.55 20.03C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35Z" /></svg>
          <span>{formatCinemaLikeBadge(item.nameplateHearts).replace(/^♥\s*/u, '')}</span>
        </span>}
      </Fragment>)}
    </div>
    {showRankOverlay && <div className="cinema-rank-debug" data-testid="cinema-rank-debug" aria-hidden="true">
      <div className="cinema-rank-comment-region" />
      {layout.map((item) => <b key={`seat-rank-${item.slot.slotId}`} data-rank={item.rank} style={{ left: `${item.x}px`, top: `${item.y + item.height * 0.68}px` }}>{item.rank}</b>)}
    </div>}
  </section>;
}

function useServerNow(serverTimeMs: number, clockOffsetMs: number) {
  const [now, setNow] = useState(serverTimeMs);
  useEffect(() => {
    setNow(Date.now() + clockOffsetMs);
    const timer = window.setInterval(() => setNow(Date.now() + clockOffsetMs), 200);
    return () => window.clearInterval(timer);
  }, [clockOffsetMs, serverTimeMs]);
  return now;
}

function CinemaScreen({ state, clockOffsetMs }: { state: CinemaStateResponse; clockOffsetMs: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const theme = useTheme();
  const [videoError, setVideoError] = useState(false);
  const [needsAudioGesture, setNeedsAudioGesture] = useState(false);
  const media = state.cinema.media;
  const serverNow = useServerNow(state.serverTimeMs, clockOffsetMs);
  const isScheduled = media.state === 'PLAYING' && (media.startsAtServerMs ?? 0) > serverNow;
  const isPlaying = media.state === 'PLAYING' && !isScheduled && !videoError;
  const isEnded = media.state === 'ENDED';
  const hasWaitingImage = theme.cinemaAssets?.['cinema.waitingBackground'];
  const source = media.mediaId ? `/cinema/media/${encodeURIComponent(media.mediaId)}` : '';

  useEffect(() => { setVideoError(false); setNeedsAudioGesture(false); }, [media.mediaId]);
  useEffect(() => {
    const element = video.current;
    if (!element || !source) return;
    let active = true;
    const sync = () => {
      if (!active || !element.duration || !Number.isFinite(element.duration)) return;
      const startsAt = media.startsAtServerMs ?? serverNow;
      const elapsed = media.state === 'PLAYING' ? Math.max(0, serverNow - startsAt) : 0;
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

  if (state.cinema.lighting === 'RESULT') return <div className="cinema-screen-result" data-layer="9" data-testid="cinema-screen-result">
    <div className="cinema-result-heading">
      <svg className="cinema-result-ticket" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M9 18h30v24H9zM15 18V7l9 7 9-7v11M17 27l5 5 10-10" />
      </svg>
      <svg className="cinema-result-laurel left" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M40 43C23 38 12 25 8 6" />
        <ellipse cx="13" cy="12" rx="5" ry="2.6" transform="rotate(45 13 12)" />
        <ellipse cx="17" cy="21" rx="5" ry="2.6" transform="rotate(32 17 21)" />
        <ellipse cx="23" cy="29" rx="5" ry="2.6" transform="rotate(22 23 29)" />
        <ellipse cx="31" cy="36" rx="5" ry="2.6" transform="rotate(12 31 36)" />
      </svg>
      <b>{normalizeCinemaText(CINEMA_COPY.resultHeading)}</b>
      <svg className="cinema-result-laurel right" viewBox="0 0 48 48" aria-hidden="true">
        <path d="M40 43C23 38 12 25 8 6" />
        <ellipse cx="13" cy="12" rx="5" ry="2.6" transform="rotate(45 13 12)" />
        <ellipse cx="17" cy="21" rx="5" ry="2.6" transform="rotate(32 17 21)" />
        <ellipse cx="23" cy="29" rx="5" ry="2.6" transform="rotate(22 23 29)" />
        <ellipse cx="31" cy="36" rx="5" ry="2.6" transform="rotate(12 31 36)" />
      </svg>
    </div>
    <div className="cinema-result-question">{normalizeCinemaText(CINEMA_COPY.resultQuestion)}</div>
    <div className="cinema-result-rows" data-testid="cinema-result-cards">{CINEMA_COPY.resultRows.map((result, index) => <article className="cinema-result-row" key={result.name} data-testid="cinema-result-card">
      <b className={`cinema-result-crown crown-${index + 1}`} aria-label={`Hạng ${index + 1}`}>{['♛', '♛', '♛', '♛'][index]}</b>
      <span className="cinema-result-name">{normalizeCinemaText(result.name)}</span>
      <div className="cinema-result-bar"><i style={{ width: `${result.percent}%` }} /></div>
      <small>{result.votes.toLocaleString('vi-VN')} <b>({result.percent}%)</b></small>
    </article>)}</div>
    <footer className="cinema-result-footer">{normalizeCinemaText(CINEMA_COPY.resultFooter)}</footer>
  </div>;
  if (isEnded) return <div className="cinema-screen-ended" data-layer="9" data-testid="cinema-screen-ended">
    <span className="cinema-result-kicker">{normalizeCinemaText(CINEMA_COPY.endedKicker)}</span>
    <b>{normalizeCinemaText(CINEMA_COPY.endedHeading)}</b>
    <small>{normalizeCinemaText(CINEMA_COPY.endedThanks)}</small>
  </div>;
  if (isPlaying && source) return <>
    <video
      ref={video}
      key={media.mediaId}
      className="cinema-screen-video"
      data-testid="cinema-screen-video"
      src={source}
      playsInline
      autoPlay
      preload="auto"
      aria-label={normalizeCinemaText(CINEMA_COPY.videoLabel)}
      onError={() => setVideoError(true)}
    />
    {needsAudioGesture && <button className="cinema-audio-unlock" type="button" data-testid="cinema-audio-unlock" onClick={() => {
      const element = video.current;
      if (!element) return;
      element.muted = false;
      void element.play().then(() => setNeedsAudioGesture(false)).catch(() => setNeedsAudioGesture(true));
    }}>{normalizeCinemaText(CINEMA_COPY.audioUnlock)}</button>}
  </>;
  return <div className={`cinema-screen-waiting ${hasWaitingImage ? 'has-waiting-image' : ''}`} data-layer="9" data-testid="cinema-screen-waiting">
    {hasWaitingImage ? <img src={hasWaitingImage} alt="" aria-hidden="true" /> : <div className="cinema-screen-waiting-art" aria-hidden="true" />}
    <span>{normalizeCinemaText(videoError || media.state === 'ERROR' ? CINEMA_COPY.waitingRetry : isScheduled ? CINEMA_COPY.scheduled : CINEMA_COPY.waiting)}</span>
  </div>;
}

export function CinemaStage({ state, clockOffsetMs = 0 }: { state: CinemaStateResponse; clockOffsetMs?: number }) {
  const theme = useTheme();
  const logo = theme.cinemaAssets?.['cinema.logo'];
  const silk = defaultCinemaSilk;
  const lighting = state.cinema.lighting;
  const effectsEnabled = new URLSearchParams(window.location.search).get('effects') !== '0';
  return <div
    className="cinema-stage"
    data-testid="cinema-stage"
    data-lighting={lighting}
    data-media-state={state.cinema.media.state}
    data-effects={effectsEnabled ? 'on' : 'off'}
  >
    <div className="cinema-theater-background" data-layer="0" />
    <div className="cinema-award-walls" data-layer="1" data-testid="cinema-award-walls" aria-hidden="true">
      {(['left', 'right'] as const).map((side) => <i key={side} className={`cinema-award-wall-${side}`}>
        {CINEMA_AWARD_POSTER_TOPS.map((top, index) => <b key={top} className="cinema-award-poster" data-testid="cinema-award-poster" data-side={side} data-poster-index={index} style={{ top: `${top}px` }} />)}
      </i>)}
    </div>
    <div className="cinema-cup-glow" data-layer="2" data-testid="cinema-cup-glow" aria-hidden="true" />
    <div className="cinema-logo" data-layer="2" data-testid="cinema-logo">{logo ? <img src={logo} alt="FREE FIRE AWARDS" /> : <span>FREE FIRE<br/><b>AWARDS</b></span>}</div>
    <div className="cinema-screen-frame" data-layer="3" data-testid="cinema-screen-frame" aria-hidden="true"><i/><b/><i/></div>
    <div className="cinema-screen-surface" data-layer="4" data-testid="cinema-screen-surface"><CinemaScreen state={state} clockOffsetMs={clockOffsetMs} /></div>
    <div className="cinema-lighting" data-layer="5" data-testid="cinema-lighting" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    <CinemaFloor effectsEnabled={effectsEnabled} />
    <Audience snapshot={state.cinema} silk={silk} />
    <div className="cinema-cue-layer" data-layer="10" aria-hidden="true" />
  </div>;
}
