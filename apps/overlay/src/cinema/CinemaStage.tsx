import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { CinemaSnapshot } from '@quiz/contracts';
import { themeAssetChildUrl, useTheme } from '../theme';
import { cinemaAudienceLayout, type CinemaAudiencePosition } from './cinemaAudience';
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
    className={`cinema-figure cinema-figure-row-${item.row}`}
    data-testid="cinema-audience-slot"
    data-slot-id={item.slot.slotId}
    data-row={item.row}
    data-depth={item.depth}
    style={{ left: `${item.x}px`, top: `${item.y}px`, transform: `translateX(-50%) scale(${item.depth})`, '--cinema-depth': item.depth } as CSSProperties}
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
  const layout = useMemo(() => cinemaAudienceLayout(snapshot.audience.slots), [snapshot.audience.slots]);
  const spriteDirectory = theme.cinemaAssets?.['cinema.chibiBank'];
  const names = layout.filter((item) => item.nameplate);
  return <section className="cinema-audience" data-layer="7" data-testid="cinema-audience" aria-label="Khán giả giả lập">
    <div className="cinema-distant-crowd" data-layer="7a" aria-hidden="true">{Array.from({ length: 48 }, (_, index) => <i key={index} style={{ left: `${1 + index * 2.08}%`, transform: `scale(${0.42 + (index % 4) * 0.035})` }} />)}</div>
    {layout.map((item) => <Figure key={item.slot.slotId} item={item} spriteUrl={safeSpriteUrl(spriteDirectory, item.slot.spriteId, theme.cinemaSprites ?? [])} />)}
    <div className="cinema-nameplates" data-layer="8" data-testid="cinema-nameplates">
      {names.map((item) => <span key={item.slot.slotId} data-testid="cinema-nameplate" data-slot-id={item.slot.slotId} style={{ left: `${item.x}px`, top: `${item.y - 24}px` }}>{item.slot.name}</span>)}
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
  const isResult = media.state === 'ENDED';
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

  if (isResult) return <div className="cinema-screen-result" data-layer="9" data-testid="cinema-screen-result">
    <span className="cinema-result-kicker">FFA AWARDS</span><b>BUỔI CHIẾU KHÉP LẠI</b><small>CẢM ƠN BẠN ĐÃ ĐỒNG HÀNH</small>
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
      aria-label="Video đang chiếu"
      onError={() => setVideoError(true)}
    />
    {needsAudioGesture && <button className="cinema-audio-unlock" type="button" data-testid="cinema-audio-unlock" onClick={() => {
      const element = video.current;
      if (!element) return;
      element.muted = false;
      void element.play().then(() => setNeedsAudioGesture(false)).catch(() => setNeedsAudioGesture(true));
    }}>Bật âm thanh màn chiếu</button>}
  </>;
  return <div className={`cinema-screen-waiting ${hasWaitingImage ? 'has-waiting-image' : ''}`} data-layer="9" data-testid="cinema-screen-waiting">
    {hasWaitingImage ? <img src={hasWaitingImage} alt="" aria-hidden="true" /> : <div className="cinema-screen-waiting-art" aria-hidden="true" />}
    <span>{videoError || media.state === 'ERROR' ? 'ĐANG CHUẨN BỊ LẠI MÀN CHIẾU' : isScheduled ? 'SẮP BẮT ĐẦU' : 'SÂN KHẤU ĐANG CHỜ'}</span>
  </div>;
}

export function CinemaStage({ state, clockOffsetMs = 0 }: { state: CinemaStateResponse; clockOffsetMs?: number }) {
  const theme = useTheme();
  const logo = theme.cinemaAssets?.['cinema.logo'];
  const curtain = theme.cinemaAssets?.['cinema.curtain'];
  const lighting = state.cinema.lighting;
  return <div
    className="cinema-stage"
    data-testid="cinema-stage"
    data-lighting={lighting}
    data-media-state={state.cinema.media.state}
  >
    <div className="cinema-theater-background" data-layer="0" />
    <div className="cinema-silk" data-layer="1" aria-hidden="true">{curtain && <img src={curtain} alt="" />}</div>
    <div className="cinema-logo" data-layer="2" data-testid="cinema-logo">{logo ? <img src={logo} alt="FREE FIRE AWARDS" /> : <span>FREE FIRE<br/><b>AWARDS</b></span>}</div>
    <div className="cinema-screen-frame" data-layer="3" data-testid="cinema-screen-frame" aria-hidden="true"><i/><b/><i/></div>
    <div className="cinema-screen-surface" data-layer="4" data-testid="cinema-screen-surface"><CinemaScreen state={state} clockOffsetMs={clockOffsetMs} /></div>
    <div className="cinema-lighting" data-layer="5" data-testid="cinema-lighting" aria-hidden="true"><i/><i/><i/><i/><i/></div>
    <div className="cinema-floor" data-layer="6" aria-hidden="true" />
    <Audience snapshot={state.cinema} />
    <div className="cinema-cue-layer" data-layer="10" aria-hidden="true" />
  </div>;
}
