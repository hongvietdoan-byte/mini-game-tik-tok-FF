import { useEffect, useRef, useState } from 'react';
import { cinemaApi } from './cinemaApi';
import type { RefObject } from 'react';
import type { P3Poll, P3PollDisplay } from './mock/p3Fixtures';
import type { LoadBoardView } from './load/loadTypes';
import { LoadMetricCards } from './load/LoadBoard';

const INITIAL_DRAFT = { title: '', subtitle: '', options: ['', ''], durationSec: 60, display: 'FULL' as P3PollDisplay, allowChange: false };

export function normalizePollOption(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').trim().toLocaleLowerCase('vi-VN').replace(/\s+/gu, ' ');
}

export function validatePollDraft(draft: { title: string; options: string[] }) {
  if (!draft.title.trim()) return { title: 'Nhập câu hỏi bình chọn.', options: [] as Array<string | null> };
  const errors: Array<string | null> = draft.options.map((option) => option.trim() ? null : 'Nhập lựa chọn.');
  if (draft.options.length < 2) return { title: '', options: errors, form: 'Cần ít nhất 2 lựa chọn.' };
  const seen = new Set<string>();
  draft.options.forEach((option, index) => {
    const key = normalizePollOption(option);
    if (!key) return;
    if (seen.has(key)) errors[index] = 'Lựa chọn bị trùng sau khi chuẩn hoá.';
    else seen.add(key);
  });
  return { title: '', options: errors, form: draft.options.length > 6 ? 'Tối đa 6 lựa chọn.' : '' };
}

function formatTime(ms: number) {
  const seconds = Math.max(0, Math.floor(ms / 1_000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function formatClosedAt(ms: number) {
  return new Date(ms).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
}

function PollBars({ poll, updatedLabel }: { poll: Extract<P3Poll, { state: 'OPEN' | 'RESULT' }>; updatedLabel: string }) {
  const tally = poll.state === 'OPEN' ? poll.tally : poll;
  const options = poll.state === 'OPEN' ? tally.options : poll.options;
  const rows = [
    ...options.map((option) => ({ index: String(option.index), label: option.label, count: option.votes, percent: option.percent, lead: option.index === 1, other: false })),
    { index: '–', label: 'Khác', count: tally.otherCount, percent: tally.otherPercent, lead: false, other: true },
  ];
  const validVotes = tally.validVotes;
  const total = validVotes + tally.otherCount;
  return <>
    <div className="cinema-p3-bars" data-testid="cinema-poll-bars">
      {rows.map((row) => <div className={`cinema-p3-bar ${row.lead ? 'lead' : ''} ${row.other ? 'other' : ''}`} key={row.other ? 'other' : row.index} data-testid="cinema-poll-bar-row">
        <span>{row.index}</span>
        <div className="cinema-p3-track"><div className="cinema-p3-fill" style={{ width: `${row.percent}%` }} /><b title={row.label}>{row.label}</b></div>
        <span className="cinema-p3-num">{row.count.toLocaleString('vi-VN')}</span>
        <span className="cinema-p3-pct">{row.percent}%</span>
      </div>)}
    </div>
    <div className="cinema-p3-total" data-testid="cinema-poll-total"><span><b>{total.toLocaleString('vi-VN')}</b> người bình chọn · <b>{validVotes.toLocaleString('vi-VN')}</b> hợp lệ</span><span>{updatedLabel}</span></div>
  </>;
}

function SoftBlockDialog({ view, onCancel, onContinue, cancelRef, dialogRef }: {
  view: LoadBoardView;
  onCancel: () => void;
  onContinue: () => void;
  cancelRef: RefObject<HTMLButtonElement>;
  dialogRef: RefObject<HTMLDivElement>;
}) {
  const metrics = view.metrics.filter((item) => ['commentsPerSecond', 'processingP99Ms'].includes(item.id));
  return <div className="cinema-p3-modal-bg" data-p3="modal" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
    <div className="cinema-p3-modal" role="dialog" aria-modal="true" aria-labelledby="cinema-poll-softblock-title" ref={dialogRef} tabIndex={-1} onKeyDown={(event) => {
      if (event.key === 'Escape') { event.preventDefault(); onCancel(); return; }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusable = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), [tabindex="0"]'));
      const first = focusable[0];
      const last = focusable.at(-1);
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }}>
      <h3 id="cinema-poll-softblock-title">Phòng đang đông</h3>
      <p>Mở bình chọn lúc này có thể làm video và giọng MC bị giật.</p>
      <LoadMetricCards metrics={metrics} />
      <div className="cinema-p3-row">
        <button ref={cancelRef} type="button" className="cinema-p3-btn ghost" onClick={onCancel}>Để sau</button>
        <button type="button" className="cinema-p3-btn" onClick={onContinue}>Vẫn mở</button>
      </div>
    </div>
  </div>;
}

export function CinemaPollPanel({ token, poll, serverTimeMs, loadView, canControl, onRefresh }: {
  token: string;
  poll: P3Poll;
  serverTimeMs: number;
  loadView: LoadBoardView | null;
  canControl: boolean;
  onRefresh: () => Promise<void>;
}) {
  const fixtureDraft = cinemaApi.getP3Fixture()?.pollDraft;
  const [draft, setDraft] = useState(() => fixtureDraft ? { ...fixtureDraft, options: [...fixtureDraft.options] } : INITIAL_DRAFT);
  const [errors, setErrors] = useState<{ title: string; options: Array<string | null>; form?: string }>({ title: '', options: [] });
  const [actionError, setActionError] = useState('');
  const [softBlock, setSoftBlock] = useState(() => cinemaApi.getP3Fixture()?.softBlockInitiallyOpen ?? false);
  const [now, setNow] = useState(Date.now);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const hadDialog = useRef(false);
  const serverOffsetMs = serverTimeMs - Date.now();
  const remaining = poll.state === 'OPEN' ? Math.max(0, poll.closesAtMs - (now + serverOffsetMs)) : 0;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (softBlock) {
      cancelRef.current?.focus();
      hadDialog.current = true;
    } else if (hadDialog.current) {
      openButtonRef.current?.focus();
      hadDialog.current = false;
    }
  }, [softBlock]);

  async function openPoll(force = false) {
    const validation = validatePollDraft(draft);
    setErrors(validation);
    if (validation.title || validation.form || validation.options.some(Boolean)) return;
    if (!force && loadView && loadView.level !== 'ok') { setSoftBlock(true); return; }
    setActionError('');
    try {
      const ack = await cinemaApi.openPoll(token, { title: draft.title.trim(), subtitle: draft.subtitle.trim() || null, options: draft.options.map((option) => option.trim()), durationSec: draft.durationSec, allowChange: draft.allowChange, display: draft.display });
      if (!ack.ok) throw new Error(ack.message ?? 'Không mở được bình chọn.');
      setSoftBlock(false);
      await onRefresh();
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : 'Không mở được bình chọn.'); }
  }

  async function runPollAction(action: 'display' | 'close' | 'clear', display?: P3PollDisplay) {
    setActionError('');
    try {
      const ack = action === 'display'
        ? await cinemaApi.displayPoll(token, display ?? (poll.state === 'IDLE' ? draft.display : poll.display))
        : action === 'close' ? await cinemaApi.closePoll(token) : await cinemaApi.clearPoll(token);
      if (!ack.ok) throw new Error(ack.message ?? 'Không cập nhật được bình chọn.');
      await onRefresh();
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : 'Không cập nhật được bình chọn.'); }
  }

  async function newQuestion() {
    if (poll.state === 'RESULT') setDraft((current) => ({ ...current, title: poll.title, subtitle: poll.subtitle ?? '', options: poll.options.map((item) => item.label), display: poll.display }));
    await runPollAction('clear');
  }

  const closeSoftBlock = () => setSoftBlock(false);
  const openDisplay = poll.state === 'IDLE' ? draft.display : poll.display;
  const closedLabel = poll.state === 'RESULT' ? `Đóng lúc ${formatClosedAt(poll.closedAtMs)}` : 'Cập nhật mỗi giây';
  const resultPoll = poll.state === 'OPEN' || poll.state === 'RESULT' ? poll : null;

  return <>
    <section className="cinema-card" data-p3="poll" data-testid="cinema-poll-panel">
      {poll.state === 'IDLE' ? <>
        <div className="cinema-p3-head"><div><span className="eyebrow">BÌNH CHỌN</span><h2>Câu hỏi bình chọn</h2></div><span className="cinema-p3-pill mute"><i />CHƯA MỞ</span></div>
        <div className="cinema-p3-block">
          <label className="cinema-p3-label" htmlFor="cinema-poll-title">Câu hỏi</label>
          <input id="cinema-poll-title" className="cinema-p3-input" value={draft.title} aria-invalid={Boolean(errors.title)} onChange={(event) => setDraft((current) => ({ ...current, title: event.currentTarget.value }))} />
          {errors.title && <p className="cinema-p3-poll-error" role="alert">{errors.title}</p>}
        </div>
        <div className="cinema-p3-block cinema-p3-poll-subtitle">
          <label className="cinema-p3-label" htmlFor="cinema-poll-subtitle">Dòng phụ (không bắt buộc)</label>
          <input id="cinema-poll-subtitle" className="cinema-p3-input" value={draft.subtitle} onChange={(event) => setDraft((current) => ({ ...current, subtitle: event.currentTarget.value }))} />
        </div>
        <div className="cinema-p3-block">
          <span className="cinema-p3-label">Lựa chọn · {draft.options.length}/6</span>
          <div className="cinema-p3-options">
            {draft.options.map((option, index) => <div className="cinema-p3-option" key={index}>
              <span>{index + 1}</span>
              <input className="cinema-p3-input" aria-label={`Lựa chọn ${index + 1}`} aria-invalid={Boolean(errors.options[index])} value={option}
                onChange={(event) => setDraft((current) => ({ ...current, options: current.options.map((item, itemIndex) => itemIndex === index ? event.currentTarget.value : item) }))} />
              <button type="button" aria-label={`Xoá lựa chọn ${index + 1}`} disabled={draft.options.length <= 2} onClick={() => setDraft((current) => ({ ...current, options: current.options.filter((_, itemIndex) => itemIndex !== index) }))}>×</button>
              {errors.options[index] && <p className="cinema-p3-poll-error">{errors.options[index]}</p>}
            </div>)}
          </div>
          {draft.options.length < 6 && <button type="button" className="cinema-p3-add" onClick={() => setDraft((current) => ({ ...current, options: [...current.options, ''] }))}>+ Thêm lựa chọn</button>}
          <p className="cinema-p3-help">Khán giả gõ số thứ tự hoặc tên, có dấu hay không đều được.</p>
          {errors.form && <p className="cinema-p3-poll-error" role="alert">{errors.form}</p>}
        </div>
        <div className="cinema-p3-grid2 cinema-p3-block">
          <label className="cinema-p3-field"><span className="cinema-p3-label">Thời gian</span><select className="cinema-p3-select" value={draft.durationSec} onChange={(event) => setDraft((current) => ({ ...current, durationSec: Number(event.currentTarget.value) as typeof current.durationSec }))}>
            {[30, 60, 90, 120, 180, 300].map((seconds) => <option value={seconds} key={seconds}>{seconds} giây</option>)}
          </select></label>
          <div><span className="cinema-p3-label">Kiểu hiển thị</span><div className="cinema-p3-seg" role="group" aria-label="Kiểu hiển thị bình chọn">
            <button type="button" aria-pressed={draft.display === 'FULL'} onClick={() => setDraft((current) => ({ ...current, display: 'FULL' }))}>Khung lớn</button>
            <button type="button" aria-pressed={draft.display === 'COMPACT'} onClick={() => setDraft((current) => ({ ...current, display: 'COMPACT' }))}>Thanh gọn</button>
          </div></div>
        </div>
        {actionError && <p className="cinema-p3-poll-error" role="alert">{actionError}</p>}
        <div className="cinema-p3-row cinema-p3-divider">
          <label className="cinema-p3-check"><input type="checkbox" checked={draft.allowChange} onChange={(event) => setDraft((current) => ({ ...current, allowChange: event.currentTarget.checked }))} />Cho đổi ý (tính phiếu cuối)</label>
          <span className="cinema-p3-spacer" />
          <button ref={openButtonRef} type="button" className="cinema-p3-btn primary" disabled={!canControl} title={!canControl ? 'Chỉ mở bình chọn khi có mã quản trị và Cinema đang hoạt động.' : undefined} onClick={() => void openPoll()}>Mở bình chọn</button>
        </div>
      </> : <>
        <div className="cinema-p3-head"><div><span className="eyebrow">{poll.state === 'OPEN' ? 'BÌNH CHỌN' : 'BÌNH CHỌN · KẾT QUẢ'}</span><h2 title={poll.title}>{poll.title}</h2></div>
          <span className={`cinema-p3-pill ${poll.state === 'OPEN' ? 'ok' : 'mute'}`}><i />{poll.state === 'OPEN' ? `ĐANG MỞ · ${formatTime(remaining)}` : 'ĐÃ ĐÓNG'}</span></div>
        {resultPoll && <div className="cinema-p3-block cinema-p3-poll-results"><PollBars poll={resultPoll} updatedLabel={closedLabel} /></div>}
        {actionError && <p className="cinema-p3-poll-error" role="alert">{actionError}</p>}
        <div className="cinema-p3-row cinema-p3-divider">
          {poll.state === 'OPEN' ? <>
            <div className="cinema-p3-seg" role="group" aria-label="Kiểu hiển thị bình chọn">
              <button type="button" aria-pressed={openDisplay === 'FULL'} onClick={() => void runPollAction('display', 'FULL')}>Khung lớn</button>
              <button type="button" aria-pressed={openDisplay === 'COMPACT'} onClick={() => void runPollAction('display', 'COMPACT')}>Thanh gọn</button>
            </div>
            <span className="cinema-p3-spacer" />
            <button type="button" className="cinema-p3-btn" disabled={!canControl} onClick={() => void runPollAction('close')}>Đóng ngay</button>
          </> : <>
            <button type="button" className="cinema-p3-btn ghost" disabled={!canControl} onClick={() => void runPollAction('clear')}>Ẩn kết quả</button>
            <span className="cinema-p3-spacer" />
            <button type="button" className="cinema-p3-btn primary" disabled={!canControl} onClick={() => void newQuestion()}>Câu hỏi mới</button>
          </>}
        </div>
      </>}
    </section>
    {softBlock && loadView && loadView.level !== 'ok' && <SoftBlockDialog view={loadView} onCancel={closeSoftBlock} onContinue={() => void openPoll(true)} cancelRef={cancelRef} dialogRef={dialogRef} />}
  </>;
}
