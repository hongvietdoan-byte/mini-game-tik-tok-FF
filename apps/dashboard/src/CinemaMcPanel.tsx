import type { AdminSnapshot, McDirectorState } from '@quiz/contracts';
import type { DashboardClient } from './api/client';
import { cinemaApi } from './cinemaApi';
import { useMcChat, MC_CHAT_STATUS_TEXT } from './useMcChat';

export function CinemaMcPanel({ client, token, snapshot, director, canControl, onRefresh, initialText }: {
  client: DashboardClient;
  token: string;
  snapshot: AdminSnapshot;
  director: McDirectorState;
  canControl: boolean;
  onRefresh: () => Promise<void>;
  initialText?: string;
}) {
  const chat = useMcChat(client, token, snapshot, initialText);
  const speaking = director.visible && (director.cueId !== null || director.pose.toUpperCase().includes('SPEAK'));
  const status = !director.visible ? 'ĐANG ẨN' : speaking ? 'ĐANG NÓI' : 'ĐANG HIỆN';
  const statusTone = director.visible ? 'ok' : 'mute';
  const setMode = async (mode: McDirectorState['mode']) => {
    if (!canControl) return;
    try {
      const ack = await cinemaApi.setMcVisibility(token, mode);
      if (!ack.ok) throw new Error(ack.message ?? 'Không cập nhật được chế độ MC.');
      await onRefresh();
    } catch (cause) { chat.setError(cause instanceof Error ? cause.message : 'Không cập nhật được chế độ MC.'); }
  };
  const queue = chat.queue.slice(-5);

  return <section className="cinema-card" data-p3="mc" data-testid="cinema-mc-panel">
    <div className="cinema-p3-head"><div><span className="eyebrow">MC KELLY</span><h2>MC trên màn chiếu</h2></div><span className={`cinema-p3-pill ${statusTone}`}><i />{status}</span></div>
    <div className="cinema-p3-block">
      <span className="cinema-p3-label">Hiển thị</span>
      <div className="cinema-p3-seg" role="group" aria-label="Hiển thị MC">
        {([
          ['AUTO', 'Tự động'], ['MANUAL_SHOW', 'Luôn hiện'], ['MANUAL_HIDE', 'Luôn ẩn'],
        ] as const).map(([mode, label]) => <button type="button" key={mode} aria-pressed={director.mode === mode} disabled={!canControl}
          title={mode === 'MANUAL_HIDE' ? 'Luôn ẩn: ẩn hình MC, vẫn đọc giọng' : !canControl ? 'Chỉ điều khiển MC khi có mã quản trị và Cinema đang hoạt động.' : undefined} onClick={() => void setMode(mode)}>{label}</button>)}
      </div>
      <p className="cinema-p3-help">Tự động: hiện khi MC nói, ẩn sau {Math.round(director.autoHideAfterMs / 1_000)} giây.</p>
    </div>
    <div className="cinema-p3-divider">
      <label className="cinema-p3-label" htmlFor="cinema-mc-text">Câu muốn MC nói</label>
      <textarea id="cinema-mc-text" className="cinema-p3-textarea" data-testid="cinema-mc-input" maxLength={120} rows={2}
        value={chat.text} onChange={(event) => chat.setText(event.currentTarget.value)} placeholder="Nhập tối đa 120 ký tự…" />
      <div className="cinema-p3-row cinema-p3-chat-controls">
        <span className="cinema-p3-count" data-testid="cinema-mc-character-count">{chat.text.length}/120</span>
        <span className="cinema-p3-spacer" />
        <label className="cinema-p3-check"><input type="checkbox" checked={chat.speak} onChange={(event) => chat.setSpeak(event.currentTarget.checked)} />Đọc giọng</label>
        <button type="button" className="cinema-p3-btn ghost" disabled={chat.busy || !chat.text.trim()} onClick={() => void chat.savePreset()}>Lưu mẫu</button>
        <button type="button" className="cinema-p3-btn primary" disabled={chat.busy || !chat.text.trim()} title={!canControl ? 'Chỉ gửi câu MC khi có mã quản trị và Cinema đang hoạt động.' : undefined} onClick={() => void chat.send()}>Gửi</button>
      </div>
      {chat.error && <p className="cinema-p3-feedback is-error" role="alert">{chat.error}</p>}
      {chat.notice && <p className="cinema-p3-feedback" role="status">{chat.notice}</p>}
    </div>
    <div className="cinema-p3-block">
      <span className="cinema-p3-label">Câu mẫu</span>
      <div className="cinema-p3-chips">
        {chat.presets.map((preset) => <button type="button" className="cinema-p3-chip" key={preset.id} title={preset.text} onClick={() => chat.setText(preset.text)}>{preset.text}</button>)}
        {!chat.presets.length && <p className="cinema-p3-help">Chưa có câu mẫu.</p>}
      </div>
    </div>
    <div className="cinema-p3-block">
      <span className="cinema-p3-label">Hàng chờ MC · {queue.filter((item) => !['DONE', 'CANCELLED'].includes(item.status)).length}/5</span>
      {queue.length ? <ul className="cinema-p3-queue">
        {queue.map((item) => <li key={item.id} data-testid="cinema-mc-queue-item">
          <b title={item.text}>{item.text}</b>
          <small className={item.status === 'PLAYING' ? 'cinema-p3-play' : ''}>
            {item.status === 'PLAYING' ? 'Đang nói · tự động' : item.status === 'QUEUED' ? 'Đang chờ · người điều khiển' : MC_CHAT_STATUS_TEXT[item.status]}
          </small>
          {['GENERATING', 'QUEUED', 'ERROR'].includes(item.status) && <button type="button" className="cinema-p3-btn ghost" disabled={chat.busy} onClick={() => void chat.updateQueueItem(item, 'cancel')}>Huỷ</button>}
          {item.status === 'ERROR' && <button type="button" className="cinema-p3-btn ghost" disabled={chat.busy} onClick={() => void chat.updateQueueItem(item, 'fallback')}>Chỉ hiện chữ</button>}
        </li>)}
      </ul> : <p className="cinema-p3-help">Chưa có câu nào.</p>}
    </div>
  </section>;
}
