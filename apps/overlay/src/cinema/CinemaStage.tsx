import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { CinemaSnapshot } from '@quiz/contracts';
import { themeAssetChildUrl, useTheme } from '../theme';
import {
  cinemaAudienceLayout,
  cinemaDecorativeCrowdLayout,
  cinemaFrontRowLayout,
  type CinemaAudiencePosition,
  type CinemaFrontFigure,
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

function safeSpriteUrl(directory: string | undefined, spriteId: string, spriteIds: readonly string[]) {
  if (!directory || !/^[a-zA-Z0-9_-]{1,80}$/u.test(spriteId)) return '';
  const placeholder = /^front-placeholder-(\d{2})$/u.exec(spriteId);
  const mappedId = spriteIds.includes(spriteId)
    ? spriteId
    : placeholder && spriteIds.length ? spriteIds[(Number(placeholder[1]) - 1) % spriteIds.length] : '';
  return mappedId ? themeAssetChildUrl(directory, `${mappedId}.png`) : '';
}

function Figure({ item, spriteUrl }: { item: CinemaAudiencePosition; spriteUrl: string }) {
  const [spriteFailed, setSpriteFailed] = useState(false);
  useEffect(() => setSpriteFailed(false), [spriteUrl]);
  return <div
    className={`cinema-figure cinema-figure-row-${item.row} cinema-figure-middle tone-${item.index % 4}`}
    data-testid="cinema-audience-slot"
    data-slot-id={item.slot.slotId}
    data-player-id={item.slot.playerId ?? item.slot.slotId}
    data-sprite-id={item.spriteId}
    data-row={item.row}
    data-column={item.column}
    data-jitter-x={item.jitterX}
    data-jitter-y={item.jitterY}
    data-depth={item.depth}
    style={{ left: `${item.x}px`, top: `${item.y}px`, width: `${item.width}px`, height: `${item.height}px`, zIndex: Math.round(item.y), transform: 'translateX(-50%)', '--cinema-depth': item.depth } as CSSProperties}
  >
    {spriteUrl && !spriteFailed ? <img src={spriteUrl} alt="" aria-hidden="true" onError={() => setSpriteFailed(true)} /> : <>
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

function DecorativeCrowd() {
  const heads = useMemo(() => cinemaDecorativeCrowdLayout(), []);
  return <div className="cinema-decorative-crowd" data-layer="7" data-testid="cinema-decorative-crowd" aria-hidden="true">
    {heads.map((head) => <i key={head.id} className={`cinema-distant-person tone-${head.tone}`} style={{
      left: `${head.x}px`, top: `${head.y}px`, width: `${head.width}px`, height: `${head.height}px`, zIndex: Math.round(head.y),
      '--cinema-depth': head.depth,
    } as CSSProperties} />)}
  </div>;
}

function FrontFigure({ item, bank }: { item: CinemaFrontFigure; bank?: string }) {
  const [spriteFailed, setSpriteFailed] = useState(false);
  const spriteId = `front-${String(item.index + 1).padStart(2, '0')}`;
  const spriteUrl = bank ? themeAssetChildUrl(bank, `${spriteId}.png`) : '';
  useEffect(() => setSpriteFailed(false), [spriteUrl]);
  return <div
    className={`cinema-front-figure tone-${item.tone}`}
    data-testid="cinema-front-figure"
    data-front-sprite-id={spriteId}
    data-depth={item.depth}
    style={{ left: `${item.x}px`, top: `${item.y}px`, width: `${item.width}px`, height: `${item.height}px`, zIndex: Math.round(item.y), transform: 'translateX(-50%)', '--cinema-depth': item.depth } as CSSProperties}
  >
    {spriteUrl && !spriteFailed ? <img src={spriteUrl} alt="" aria-hidden="true" onError={() => setSpriteFailed(true)} /> : <>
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

function Audience({ snapshot }: { snapshot: CinemaSnapshot }) {
  const theme = useTheme();
  const spriteIds = theme.cinemaSprites ?? [];
  const layout = useMemo(() => cinemaAudienceLayout(snapshot.audience.slots, spriteIds), [snapshot.audience.slots, spriteIds]);
  const frontFigures = useMemo(() => cinemaFrontRowLayout(), []);
  const spriteDirectory = theme.cinemaAssets?.['cinema.chibiBank'];
  const frontRowBank = (theme.cinemaAssets as Record<string, string> | undefined)?.['cinema.frontRowBank'];
  const names = layout.filter((item) => item.nameplate);
  return <section className="cinema-audience" data-layer="7" data-testid="cinema-audience" aria-label={normalizeCinemaText(CINEMA_COPY.audienceLabel)}>
    {layout.map((item) => <Figure key={item.slot.slotId} item={item} spriteUrl={safeSpriteUrl(spriteDirectory, item.spriteId, spriteIds)} />)}
    <div className="cinema-front-crowd" data-layer="8" data-testid="cinema-front-crowd" aria-hidden="true">
      {frontFigures.map((item) => <FrontFigure key={item.id} item={item} bank={frontRowBank} />)}
    </div>
    <div className="cinema-nameplates" data-layer="9" data-testid="cinema-nameplates">
      {names.map((item) => <span key={item.slot.slotId} data-testid="cinema-nameplate" data-slot-id={item.slot.slotId}
        style={{ left: `${item.nameplateLeft}px`, top: `${item.nameplateTop}px`, width: `${item.nameplateWidth}px` }}>
        <i className="cinema-nameplate-crown" aria-hidden="true">♛</i>
        <b>{normalizeCinemaText(item.nameplateText ?? '')}</b>
      </span>)}
    </div>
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
  const lighting = state.cinema.lighting;
  return <div
    className="cinema-stage"
    data-testid="cinema-stage"
    data-lighting={lighting}
    data-media-state={state.cinema.media.state}
  >
    <div className="cinema-theater-background" data-layer="0" />
    <div className="cinema-silk" data-layer="1" aria-hidden="true">
      <svg viewBox="0 0 1080 1920" preserveAspectRatio="none">
        <defs><linearGradient id="cinema-silk-gold" x1="0" x2="1"><stop stopColor="#8e351e"/><stop offset=".48" stopColor="#ffd66d"/><stop offset="1" stopColor="#a44b23"/></linearGradient></defs>
        <path d="M-30 0 C115 72 136 215 338 286" />
        <path d="M1110 0 C965 72 944 215 742 286" />
        <path d="M-30 1920 C116 1850 152 1727 382 1668" />
        <path d="M1110 1920 C964 1850 928 1727 698 1668" />
      </svg>
    </div>
    <div className="cinema-logo" data-layer="2" data-testid="cinema-logo">{logo ? <img src={logo} alt="FREE FIRE AWARDS" /> : <span>FREE FIRE<br/><b>AWARDS</b></span>}</div>
    <div className="cinema-screen-frame" data-layer="3" data-testid="cinema-screen-frame" aria-hidden="true"><i/><b/><i/></div>
    <div className="cinema-screen-surface" data-layer="4" data-testid="cinema-screen-surface"><CinemaScreen state={state} clockOffsetMs={clockOffsetMs} /></div>
    <div className="cinema-lighting" data-layer="5" data-testid="cinema-lighting" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    <div className="cinema-floor" data-layer="6" aria-hidden="true" />
    <DecorativeCrowd />
    <Audience snapshot={state.cinema} />
    <div className="cinema-cue-layer" data-layer="10" aria-hidden="true" />
  </div>;
}
