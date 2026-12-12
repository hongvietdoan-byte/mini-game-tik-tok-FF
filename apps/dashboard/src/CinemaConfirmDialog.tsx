import { useEffect, useRef } from 'react';

export function CinemaConfirmDialog({ body, onCancel, onContinue }: {
  body: string;
  onCancel: () => void;
  onContinue: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    return () => previousFocus.current?.focus();
  }, []);

  return <div className="cinema-confirm-backdrop" role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget) onCancel();
  }}>
    <div className="cinema-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="cinema-confirm-title" ref={dialogRef} tabIndex={-1}
      onKeyDown={(event) => {
        if (event.key === 'Escape') { event.preventDefault(); onCancel(); return; }
        if (event.key !== 'Tab' || !dialogRef.current) return;
        const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'));
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first || !last) return;
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }}>
      <h2 id="cinema-confirm-title">Xác nhận thao tác</h2>
      <p>{body}</p>
      <div className="cinema-confirm-actions">
        <button ref={cancelRef} type="button" className="cinema-confirm-cancel" onClick={onCancel}>Huỷ</button>
        <button type="button" className="cinema-confirm-continue" onClick={onContinue}>Tiếp tục</button>
      </div>
    </div>
  </div>;
}
