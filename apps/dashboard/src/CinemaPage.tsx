import { useCallback, useEffect, useRef, useState } from 'react';
import type { CinemaCrowdVariant, CinemaMediaRecord } from '@quiz/contracts';
import { cinemaApi, type CinemaMediaCommandInput, type CinemaStateResponse } from './cinemaApi';
import './cinema.css';

function dateTimeLocal(value: number) {
  const date = new Date(value - new Date().getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
}

function MutedPreview({ state, media }: { state: CinemaStateResponse | null; media: CinemaMediaRecord | null }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const element = video.current;
    if (!element || !state || !media) return;
    const playback = state.cinema.media;
    if (playback.mediaId !== media.id) return;
    const sync = () => {
      const start = playback.startsAtServerMs ?? state.serverTimeMs;
      const targetMs = playback.positionMs + (playback.state === 'PLAYING' ? Math.max(0, Date.now() - start) : 0);
      if (Math.abs(element.currentTime * 1000 - targetMs) > 600) element.currentTime = targetMs / 1000;
      if (playback.state === 'PLAYING') void element.play().catch(() => undefined);
      else element.pause();
    };
    if (element.readyState >= 1) sync();
    else element.addEventListener('loadedmetadata', sync, { once: true });
    return () => element.removeEventListener('loadedmetadata', sync);
  }, [media?.id, state?.serverTimeMs, state?.cinema.media.mediaId, state?.cinema.media.positionMs, state?.cinema.media.startsAtServerMs, state?.cinema.media.state]);

  return <div className="cinema-preview" data-testid="cinema-preview">
    {media ? <video ref={video} key={media.id} src={`/cinema/media/${encodeURIComponent(media.id)}`} muted playsInline controls aria-label="Preview video tắt tiếng" />
      : <div className="cinema-preview-empty"><span>FFA AWARDS</span><b>MÀN CHIẾU</b><small>Chọn hoặc nhập một video để xem preview tắt tiếng.</small></div>}
    <span className="cinema-muted-badge">PREVIEW · TẮT TIẾNG</span>
  </div>;
}

export function CinemaPage({ token }: { token: string }) {
  const [state, setState] = useState<CinemaStateResponse | null>(null);
  const [media, setMedia] = useState<CinemaMediaRecord[]>([]);
  const [scheduleValue, setScheduleValue] = useState(() => dateTimeLocal(Date.now() + 10_000));
  const [seekValue, setSeekValue] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [likeLeaders, setLikeLeaders] = useState<Array<{ rank: number; safeDisplayName: string; likeCount: number }>>([]);
  const [likeCountsApproximate, setLikeCountsApproximate] = useState(true);
  const [crowdVariant, setCrowdVariant] = useState<CinemaCrowdVariant>('A');
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    try {
      const [next, list, likes] = await Promise.all([
        cinemaApi.getState(), token ? cinemaApi.listMedia(token) : Promise.resolve({ media: [] }), cinemaApi.getTopLikes(),
      ]);
      setState(next);
      setMedia(list.media);
      setCrowdVariant(next.cinema.audience.variant);
      setLikeLeaders(likes.leaders);
      setLikeCountsApproximate(likes.approximate);
      setSeekValue(next.cinema.media.positionMs);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không tải được trạng thái Cinema.');
    }
  }, [token]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 1000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const selected = media.find((item) => item.id === state?.cinema.media.mediaId) ?? null;
  const mediaState = state?.cinema.media;
  const canControl = Boolean(token && state?.appMode === 'CINEMA' && !busy);

  async function runCommand(command: CinemaMediaCommandInput) {
    if (!state || !token) return;
    setBusy(true);
    setMessage('');
    try {
      const ack = await cinemaApi.command(token, command, state.revision);
      if (!ack.ok) throw new Error(ack.message ?? 'Lệnh video bị từ chối.');
      setMessage('Đã nhận lệnh video.');
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không thực hiện được lệnh video.'); }
    finally { setBusy(false); }
  }

  async function importVideo(file?: File) {
    if (!file || !token) return;
    if (!/\.(mp4|webm)$/iu.test(file.name)) { setMessage('Chỉ nhận video .mp4 hoặc .webm.'); return; }
    if (file.size > 2 * 1024 * 1024 * 1024) { setMessage('Video vượt giới hạn 2 GB.'); return; }
    setBusy(true);
    setMessage('Đang nhập video và kiểm tra codec…');
    try {
      const added = await cinemaApi.importMedia(token, file);
      setMessage(added.warning ?? `Đã thêm “${added.label}” vào thư viện.`);
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không nhập được video.'); }
    finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  }

  async function changeCrowd(variant: CinemaCrowdVariant) {
    setCrowdVariant(variant);
    if (!state || !token) return;
    setBusy(true);
    try {
      const ack = await cinemaApi.setCrowdVariant(token, variant, state.revision);
      if (!ack.ok) throw new Error(ack.message ?? 'Không cập nhật được phương án khán giả.');
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không cập nhật được phương án khán giả.'); }
    finally { setBusy(false); }
  }

  async function resetLikes() {
    if (!state || !token) return;
    setBusy(true);
    try {
      const ack = await cinemaApi.resetLikes(token, state.revision);
      if (!ack.ok) throw new Error(ack.message ?? 'Không đặt lại được buổi xem.');
      setMessage('Đã đặt lại bảng tim cho buổi xem hiện tại.');
      await refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Không đặt lại được buổi xem.'); }
    finally { setBusy(false); }
  }

  return <main className="cinema-dashboard" data-testid="cinema-dashboard">
    <section className="cinema-page-heading">
      <div><span className="eyebrow">CINEMA · FFA AWARDS</span><h1>Điều khiển màn chiếu</h1><p>Video phát trên Overlay chương trình. Preview Dashboard luôn tắt tiếng.</p></div>
      <span className={`cinema-state-pill cinema-state-${mediaState?.state.toLowerCase() ?? 'empty'}`}>{mediaState?.state ?? 'ĐANG TẢI'}</span>
    </section>
    {message && <div className="cinema-message" role="status">{message}</div>}
    {state?.appMode !== 'CINEMA' && <div className="cinema-mode-notice" role="note">Đổi sang Cinema bằng nút trên cùng để phát và điều khiển video.</div>}
    <div className="cinema-dashboard-grid">
      <section className="cinema-card cinema-library-card">
        <div className="cinema-card-title"><div><span className="eyebrow">THƯ VIỆN CỤC BỘ</span><h2>Video</h2></div><button type="button" className="primary-button" disabled={!token || busy} onClick={() => fileInput.current?.click()}>Nhập video</button>
          <input ref={fileInput} className="sr-only" type="file" accept="video/mp4,video/webm,.mp4,.webm" onChange={(event) => void importVideo(event.currentTarget.files?.[0])} />
        </div>
        <p className="cinema-hint">Chỉ nhận MP4 / WebM. Video được lưu trong data/cinema/media, ngoài Git.</p>
        <div className="cinema-media-list">
          {media.length ? media.map((item) => <article className={`cinema-media-row ${selected?.id === item.id ? 'is-selected' : ''}`} key={item.id}>
            <div><b>{item.label}</b><small>{item.mimeType} · {item.durationMs ? `${Math.round(item.durationMs / 1000)} giây` : 'Chưa rõ thời lượng'} · {item.videoCodec ?? 'codec chưa rõ'}</small>{item.warning && <small className="cinema-warning">{item.warning}</small>}</div>
            <button type="button" disabled={!canControl} onClick={() => void runCommand({ type: 'SELECT', mediaId: item.id })}>{selected?.id === item.id ? 'Đang chọn' : 'Chọn'}</button>
          </article>) : <p className="cinema-empty">Thư viện chưa có video.</p>}
        </div>
      </section>

      <section className="cinema-card cinema-control-card">
        <div className="cinema-card-title"><div><span className="eyebrow">ĐIỀU KHIỂN PHÁT</span><h2>{selected?.label ?? 'Chưa chọn video'}</h2></div></div>
        <MutedPreview state={state} media={selected} />
        {selected?.warning && <p className="cinema-warning cinema-warning-panel">{selected.warning}</p>}
        {mediaState?.error && <p className="cinema-warning cinema-warning-panel" role="alert">{mediaState.error}. Overlay sẽ giữ nền chờ.</p>}
        <div className="cinema-controls">
          <button className="primary-button" type="button" disabled={!canControl || !selected || mediaState?.state === 'PLAYING'} onClick={() => void runCommand({ type: 'PLAY' })}>Phát ngay</button>
          <button type="button" disabled={!canControl || mediaState?.state !== 'PLAYING'} onClick={() => void runCommand({ type: 'PAUSE' })}>Tạm dừng</button>
          <button type="button" disabled={!canControl} onClick={() => void runCommand({ type: 'NEXT' })}>Video kế tiếp</button>
        </div>
        <div className="cinema-seek-row"><input aria-label="Vị trí video" type="range" min="0" max={mediaState?.durationMs ?? 0} step="1000" value={Math.min(seekValue, mediaState?.durationMs ?? 0)} disabled={!canControl || !selected} onChange={(event) => setSeekValue(Number(event.currentTarget.value))} /><span>{Math.floor(seekValue / 1000)}s / {Math.floor((mediaState?.durationMs ?? 0) / 1000)}s</span><button type="button" disabled={!canControl || !selected} onClick={() => void runCommand({ type: 'SEEK', positionMs: seekValue })}>Tua</button></div>
        <div className="cinema-schedule"><label>Hẹn giờ phát<input aria-label="Hẹn giờ phát" type="datetime-local" value={scheduleValue} onChange={(event) => setScheduleValue(event.currentTarget.value)} /></label><button type="button" disabled={!canControl || !selected} onClick={() => { const startsAtServerMs = new Date(scheduleValue).getTime(); if (!Number.isFinite(startsAtServerMs)) { setMessage('Chọn thời điểm phát hợp lệ.'); return; } void runCommand({ type: 'PLAY', startsAtServerMs }); }}>Đặt lịch</button><small>Overlay mở muộn sẽ tự tua theo giờ máy chủ.</small></div>
        <div className="cinema-audience-control" data-testid="cinema-crowd-variant-control">
          <label htmlFor="cinema-crowd-variant">Phương án khán giả</label>
          <select id="cinema-crowd-variant" aria-label="Phương án khán giả" value={crowdVariant} disabled={!canControl} onChange={(event) => void changeCrowd(event.currentTarget.value as CinemaCrowdVariant)}>
            <option value="A">A · 30 người</option><option value="B">B · 40 người</option><option value="C">C · 50 người</option>
          </select>
          <small>Overlay có thể chọn riêng bằng ?crowd=A, B hoặc C. Mỗi người hiển thị tên.</small>
        </div>
        <section className="cinema-like-leaderboard" data-testid="cinema-like-leaderboard" aria-label="Top 20 thả tim">
          <div className="cinema-card-title"><div><span className="eyebrow">BUỔI XEM HIỆN TẠI</span><h3>Top 20 thả tim</h3></div><button type="button" disabled={!canControl} onClick={() => void resetLikes()}>Đặt lại buổi xem</button></div>
          <p className="cinema-hint">Số tim gần đúng vì TikTok gộp và lấy mẫu sự kiện khi phòng đông.</p>
          <ol>{likeLeaders.map((leader) => <li key={`${leader.rank}-${leader.safeDisplayName}`}><b>{leader.safeDisplayName}</b><span>♥ {leader.likeCount.toLocaleString('vi-VN')}</span></li>)}</ol>
          {!likeLeaders.length && <p className="cinema-empty">Chưa nhận được lượt tim trong buổi xem này.</p>}
          <small>{likeCountsApproximate ? 'Làm mới theo nhịp 5 giây · điểm đang giữ trong RAM.' : ''}</small>
        </section>
        <p className="cinema-poll-state">Bình chọn: <b>IDLE</b> · Phase 1 không nhận comment.</p>
      </section>
    </div>
  </main>;
}
