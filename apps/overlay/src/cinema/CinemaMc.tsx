import { useEffect, useMemo, useState } from 'react';
import type { CinemaSnapshot } from '@quiz/contracts';
import { McSequence } from '../v3/mc/mc-sequence-player';
import { paginateCinemaMcText } from './cinemaMcText';

type CinemaViewState = 'PLAYING' | 'POLL' | 'POLLC' | 'RESULT' | 'IDLE';

function measureCinemaMcText(text: string) {
  const context = document.createElement('canvas').getContext('2d');
  if (!context) return Array.from(text).length * 14;
  context.font = '600 28px "Segoe UI", Arial, sans-serif';
  return context.measureText(text).width;
}

export function CinemaMc({ snapshot, viewState }: { snapshot: Pick<CinemaSnapshot, 'mc'>; viewState: CinemaViewState }) {
  const visible = snapshot.mc.visible;
  const text = typeof snapshot.mc.text === 'string' && snapshot.mc.text.trim() ? snapshot.mc.text : null;
  const [hasShown, setHasShown] = useState(false);
  const [pageIndex, setPageIndex] = useState(0);
  const pages = useMemo(() => text ? paginateCinemaMcText(text, measureCinemaMcText, 792) : [], [text]);
  const activePage = pages[pageIndex] ?? pages[0];

  useEffect(() => {
    if (visible) setHasShown(true);
  }, [visible]);

  useEffect(() => { setPageIndex(0); }, [visible, text]);

  useEffect(() => {
    if (!visible || pages.length < 2 || !activePage) return;
    const timer = window.setTimeout(() => setPageIndex((current) => (current + 1) % pages.length), activePage.durationMs);
    return () => window.clearTimeout(timer);
  }, [visible, pages, pageIndex, activePage]);

  return <div
    className="cinema-mc-layer"
    data-testid="cinema-mc-layer"
    data-visible={visible ? 'true' : 'false'}
    data-view-state={viewState}
    aria-hidden={!visible}
  >
    {hasShown && <div className="cinema-mc-avatar" data-testid="cinema-mc-avatar">
      <McSequence state="idle" />
    </div>}
    {text && activePage && <aside className="cinema-mc-bubble" data-testid="cinema-mc-bubble" aria-label={`MC Kelly: ${text}`}>
      <span className="cinema-mc-text" data-testid="cinema-mc-text" data-page-index={pageIndex}
        data-page-count={pages.length} aria-live="polite" aria-atomic="true">{activePage.text}</span>
    </aside>}
  </div>;
}
