import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { CinemaSnapshot } from '@quiz/contracts';
import type { CinemaState } from '@quiz/cinema-core';
import { useTheme } from '../theme';
import {
  CINEMA_CHARACTER_ASSET_ROOT,
  CINEMA_CHAIR_ASSET,
  CINEMA_HEAD_SPRITES,
  CINEMA_PLACEHOLDER_ROOT,
  cinemaAudienceLayout,
  measuredCinemaNameplateText,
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
        const response = await fetch('/api/cinema/state', { cache: 'no-store' });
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

function SeatChair({ item }: { item: CinemaAudiencePosition }) {
  const [fallback, setFallback] = useState(false);
  const [missing, setMissing] = useState(false);
  const image = fallback ? `${CINEMA_PLACEHOLDER_ROOT}/chair-front.png` : CINEMA_CHAIR_ASSET;
  return <div className="cinema-seat" data-testid="cinema-seat" data-seat-id={item.seat.seatId}
    data-row={item.seat.row} data-column={item.seat.column}
    style={{ left: `${item.chairLeft}px`, top: `${item.chairTop}px`, width: `${item.chairWidth}px`, height: `${item.chairHeight}px`, '--cinema-depth': item.depth } as CSSProperties}>
    {missing ? <i className="cinema-seat-fallback" data-testid="cinema-seat-fallback" aria-hidden="true" />
      : <img src={image} alt="" aria-hidden="true" onError={() => fallback ? setMissing(true) : setFallback(true)} />}
  </div>;
}

function SeatHead({ item }: { item: CinemaAudiencePosition }) {
  const [fallback, setFallback] = useState(false);
  const [missing, setMissing] = useState(false);
  const characterId = item.spriteId && /^[a-zA-Z0-9_-]{1,80}$/u.test(item.spriteId) ? item.spriteId : '';
  const desired = characterId ? `${CINEMA_CHARACTER_ASSET_ROOT}/${encodeURIComponent(characterId)}/base.png` : '';
  const placeholder = `${CINEMA_PLACEHOLDER_ROOT}/${CINEMA_HEAD_SPRITES[item.seatIndex % CINEMA_HEAD_SPRITES.length]}.png`;
  return <div className="cinema-occupant" data-testid="cinema-audience-slot" data-player-id={item.playerId ?? ''}
    data-seat-id={item.seat.seatId} data-rank={item.rank ?? ''} data-row={item.seat.row} data-column={item.seat.column}
    style={{ left: `${item.headLeft ?? 0}px`, top: `${item.headTop ?? 0}px`, width: `${item.headWidth ?? 0}px`, height: `${item.headHeight ?? 0}px` }}>
    {missing ? <i className="cinema-head-fallback" data-testid="cinema-head-fallback" aria-hidden="true" />
      : <img src={!fallback && desired ? desired : placeholder} alt="" aria-hidden="true"
        onError={() => desired && !fallback ? setFallback(true) : setMissing(true)} />}
  </div>;
}

function SeatNameplate({ item }: { item: CinemaAudiencePosition }) {
  if (!item.occupant || !item.safeName) return null;
  const contentWidth = Math.max(0, item.nameplateWidth - 26);
  const name = measuredCinemaNameplateText(item.safeName, contentWidth, item.nameplateFontSize);
  return <span className="cinema-nameplate" data-testid="cinema-nameplate" data-seat-id={item.seat.seatId}
    data-player-id={item.playerId ?? ''} data-rank={item.rank ?? ''} data-row={item.seat.row} data-column={item.seat.column}
    title={item.safeName}
    style={{ left: `${item.nameplateLeft}px`, top: `${item.nameplateTop}px`, width: `${item.nameplateWidth}px`, height: `${item.nameplateHeight}px`, fontSize: `${item.nameplateFontSize}px` }}>
    <svg className="cinema-nameplate-crown" viewBox="0 0 24 20" aria-hidden="true"><path d="M2 5 7 9 11.5 2 16 9 22 5 19.5 16H4.5L2 5Zm2 13h16" /></svg>
    <b>{normalizeCinemaText(name)}</b>
  </span>;
}

function AudienceView({ snapshot }: { snapshot: CinemaSnapshot }) {
  const layout = useMemo(() => cinemaAudienceLayout(snapshot.audience.slots), [snapshot.audience.slots]);
  const rows = [...new Set(layout.map((item) => item.seat.row))];
  return <section className="cinema-audience" data-layer="7" data-testid="cinema-audience" aria-label={normalizeCinemaText(CINEMA_COPY.audienceLabel)}>
    {rows.map((row) => {
      const items = layout.filter((item) => item.seat.row === row);
      const footY = items[0]!.seat.footY;
      return <div className={`cinema-seat-row cinema-seat-row-${row}`} key={row} data-row={row} data-testid="cinema-seat-row" style={{ zIndex: row, '--cinema-depth': items[0]!.depth } as CSSProperties}>
        <i className="cinema-step" data-testid="cinema-step" data-row={row} style={{ top: `${footY - 5}px` }} aria-hidden="true" />
        {items.filter((item) => item.occupant).map((item) => <SeatHead key={`head-${item.seat.seatId}`} item={item} />)}
        {items.map((item) => <SeatChair key={`seat-${item.seat.seatId}`} item={item} />)}
        {items.map((item) => <SeatNameplate key={`name-${item.seat.seatId}`} item={item} />)}
      </div>;
    })}
  </section>;
}

const Audience = memo(AudienceView, (previous, next) => {
  const left = previous.snapshot.audience;
  const right = next.snapshot.audience;
  return left.variant === right.variant && left.slots.length === right.slots.length
    && left.slots.every((slot, index) => {
      const other = right.slots[index];
      return Boolean(other && slot.slotId === other.slotId && slot.playerId === other.playerId
        && slot.spriteId === other.spriteId && slot.name === other.name
        && slot.likeCount === other.likeCount && slot.rank === other.rank);
    });
});

function CinemaScreen({ state, viewState, clockOffsetMs }: { state: CinemaStateResponse; viewState: CinemaState; clockOffsetMs: number }) {
  const video = useRef<HTMLVideoElement>(null);
  const theme = useTheme();
  const [videoError, setVideoError] = useState(false);
  const [needsAudioGesture, setNeedsAudioGesture] = useState(false);
  const media = state.cinema.media;
  const serverNow = Date.now() + clockOffsetMs;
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

  if (viewState === 'RESULT') return <div className="cinema-screen-result" data-layer="9" data-testid="cinema-screen-result">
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
  if (viewState === 'POLL') return <div className="cinema-screen-poll" data-layer="9" data-testid="cinema-screen-poll">
    <span className="cinema-poll-kicker">BÌNH CHỌN TRỰC TIẾP</span>
    <b>Bạn yêu thích phần trình diễn nào?</b>
    <span className="cinema-poll-timer">00:42</span>
    <div className="cinema-poll-options" data-testid="cinema-poll-options">
      {['Sao Băng', 'Mây Lạc', 'Gió Neon', 'Lửa Tím'].map((option, index) => <div className="cinema-poll-option" key={option}>
        <span>{option}</span><b>{[42, 25, 18, 10][index]}%</b><i style={{ width: `${[42, 25, 18, 10][index]}%` }} />
      </div>)}
    </div>
    <small>1.000 phiếu hợp lệ · Khác 5%</small>
  </div>;
  if (isEnded && viewState === 'IDLE') return <div className="cinema-screen-ended" data-layer="9" data-testid="cinema-screen-ended">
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
  const lighting = state.cinema.lighting;
  const phase = new URLSearchParams(window.location.search).get('phase');
  const viewState: CinemaState = phase === 'PLAYING' || phase === 'POLL' || phase === 'RESULT' || phase === 'IDLE'
    ? phase
    : lighting === 'PLAYING' ? 'PLAYING' : lighting === 'RESULT' ? 'RESULT' : 'IDLE';
  const effectsEnabled = new URLSearchParams(window.location.search).get('effects') !== '0';
  return <div
    className="cinema-stage"
    data-testid="cinema-stage"
    data-lighting={lighting}
    data-state={viewState}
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
    <div className="cinema-screen-surface" data-layer="4" data-testid="cinema-screen-surface"><CinemaScreen state={state} viewState={viewState} clockOffsetMs={clockOffsetMs} /></div>
    <div className="cinema-lighting" data-layer="5" data-testid="cinema-lighting" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    <CinemaFloor effectsEnabled={effectsEnabled} />
    <Audience snapshot={state.cinema} />
    <div className="cinema-cue-layer" data-layer="10" aria-hidden="true" />
  </div>;
}
