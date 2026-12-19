import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { MAX_CINEMA_MEDIA_BYTES, type CinemaMediaJob, type CinemaMediaRecord } from '@quiz/contracts';
import { cinemaApi, type CinemaMediaCommandInput } from './cinemaApi';
import { formatBytes, remoteCinemaMediaKind, validateCinemaMediaUrl } from './p3Ui';

type FileJob = {
  id: string;
  source: 'FILE';
  fileName: string;
  file: File;
  state: 'QUEUED' | 'DOWNLOADING' | 'FAILED';
  receivedBytes: number;
  totalBytes: number;
  error: string | null;
};
type FixtureFileJob = Omit<CinemaMediaJob, 'source'> & { source: 'FILE' };
type LibraryJob = CinemaMediaJob | FixtureFileJob | FileJob;

function mediaDuration(durationMs: number | null) {
  if (durationMs === null) return 'Chưa rõ thời lượng';
  const seconds = Math.floor(durationMs / 1_000);
  return `${Math.floor(seconds / 60)} phút ${String(seconds % 60).padStart(2, '0')} giây`;
}

export function CinemaLibraryPanel({
  token, media, remoteJobs, selectedMediaId, playingMediaId, backgroundMediaId, canControl, isLive, onSelect, onSetBackground, onRefresh, onToast, onRequestConfirm, onActiveJobCount,
}: {
  token: string;
  media: CinemaMediaRecord[];
  remoteJobs: Array<CinemaMediaJob | FixtureFileJob>;
  selectedMediaId: string | null;
  playingMediaId: string | null;
  backgroundMediaId: string | null;
  canControl: boolean;
  isLive: boolean;
  onSelect: (command: CinemaMediaCommandInput) => void;
  onSetBackground: (mediaId: string | null) => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string, kind?: 'success' | 'error' | 'info') => void;
  onRequestConfirm: (body: string, onContinue: () => void) => void;
  onActiveJobCount: (count: number) => void;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const fixture = cinemaApi.getP3Fixture();
  const queue = useRef<FileJob[]>([]);
  const aborters = useRef(new Map<string, AbortController>());
  const cancelled = useRef(new Set<string>());
  const uploading = useRef(false);
  const priorRemoteJobs = useRef(remoteJobs);
  const [fileJobs, setFileJobs] = useState<FileJob[]>([]);
  const [url, setUrl] = useState(() => fixture?.linkUrl ?? '');
  const [linkError, setLinkError] = useState(() => fixture?.linkError ?? '');
  const [busyLink, setBusyLink] = useState(false);
  const [actionError, setActionError] = useState('');
  const [deletingMediaId, setDeletingMediaId] = useState<string | null>(null);

  useEffect(() => {
    const previous = priorRemoteJobs.current;
    const current = new Set(remoteJobs.map((job) => job.id));
    for (const job of previous) {
      if (current.has(job.id) || cancelled.current.has(job.id)) continue;
      const finished = media.find((item) => item.fileName === job.fileName || item.label === job.label);
      if (finished) onToast(`Đã thêm “${finished.label}” vào thư viện.`);
    }
    priorRemoteJobs.current = remoteJobs;
  }, [media, onToast, remoteJobs]);

  const updateFileJob = useCallback((id: string, update: Partial<FileJob>) => {
    setFileJobs((current) => current.map((job) => job.id === id ? { ...job, ...update } : job));
  }, []);

  const drainUploads = useCallback(async () => {
    if (uploading.current) return;
    uploading.current = true;
    try {
      while (queue.current.length) {
        const job = queue.current.shift()!;
        if (cancelled.current.delete(job.id)) continue;
        const controller = new AbortController();
        aborters.current.set(job.id, controller);
        updateFileJob(job.id, { state: 'DOWNLOADING', error: null });
        try {
          const added = await cinemaApi.importMedia(token, job.file, (receivedBytes, totalBytes) => {
            updateFileJob(job.id, { receivedBytes, totalBytes });
          }, controller.signal);
          setFileJobs((current) => current.filter((item) => item.id !== job.id));
          onToast(`Đã thêm “${added.label}” vào thư viện.`);
          await onRefresh();
        } catch (cause) {
          if (cancelled.current.delete(job.id) || (cause instanceof DOMException && cause.name === 'AbortError')) {
            setFileJobs((current) => current.filter((item) => item.id !== job.id));
          } else {
            updateFileJob(job.id, { state: 'FAILED', error: cause instanceof Error ? cause.message : 'Không nhập được video.' });
          }
        } finally { aborters.current.delete(job.id); }
      }
    } finally { uploading.current = false; }
  }, [onRefresh, onToast, token, updateFileJob]);

  const addFiles = (files: FileList | File[]) => {
    const accepted: FileJob[] = [];
    const invalid: FileJob[] = [];
    for (const file of Array.from(files)) {
      const job: FileJob = { id: `file-${crypto.randomUUID()}`, source: 'FILE', fileName: file.name, file, state: 'QUEUED', receivedBytes: 0, totalBytes: file.size, error: '' };
      if (!/\.(mp4|webm)$/iu.test(file.name)) invalid.push({ ...job, state: 'FAILED', error: 'Chỉ nhận video .mp4 hoặc .webm.' });
      else if (file.size > MAX_CINEMA_MEDIA_BYTES) invalid.push({ ...job, state: 'FAILED', error: 'Video vượt giới hạn 10 GB.' });
      else accepted.push(job);
    }
    if (invalid.length) setFileJobs((current) => [...current, ...invalid]);
    if (accepted.length) {
      setFileJobs((current) => [...current, ...accepted]);
      queue.current.push(...accepted);
      void drainUploads();
    }
  };

  async function submitLink() {
    setBusyLink(true); setLinkError('');
    try {
      if (remoteCinemaMediaKind(url)) await cinemaApi.addRemoteMedia(token, url.trim());
      else await cinemaApi.addLink(token, url.trim());
      setUrl('');
      await onRefresh();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Không thêm được link video.';
      setLinkError(message);
      onToast(message, 'error');
    } finally { setBusyLink(false); }
  }

  function addLink(event: FormEvent) {
    event.preventDefault();
    const remoteKind = remoteCinemaMediaKind(url);
    const error = validateCinemaMediaUrl(url);
    if (error) { setLinkError(error); return; }
    if (isLive) {
      onRequestConfirm(remoteKind
        ? `Nguồn ${remoteKind === 'YOUTUBE' ? 'YouTube' : 'Google Drive'} phụ thuộc mạng khi phát live. Vẫn thêm?`
        : 'Đang live — tải file lớn có thể làm giật stream. Vẫn tải?', () => void submitLink());
      return;
    }
    void submitLink();
  }

  async function cancelJob(job: LibraryJob) {
    setActionError('');
    if (job.source === 'FILE' && 'file' in job) {
      cancelled.current.add(job.id);
      queue.current = queue.current.filter((item) => item.id !== job.id);
      aborters.current.get(job.id)?.abort();
      setFileJobs((current) => current.filter((item) => item.id !== job.id));
      return;
    }
    cancelled.current.add(job.id);
    try { await cinemaApi.cancelJob(token, job.id); await onRefresh(); }
    catch (cause) { setActionError(cause instanceof Error ? cause.message : 'Không huỷ được việc tải link.'); cancelled.current.delete(job.id); }
  }

  async function retryJob(job: LibraryJob) {
    if (job.source === 'FILE' && 'file' in job) {
      cancelled.current.delete(job.id);
      updateFileJob(job.id, { state: 'QUEUED', error: null, receivedBytes: 0 });
      queue.current.push(job);
      void drainUploads();
      return;
    }
    try { await cinemaApi.retryJob(token, job.id); await onRefresh(); }
    catch (cause) { setActionError(cause instanceof Error ? cause.message : 'Không thử lại được link.'); }
  }

  async function removeFailed(job: LibraryJob) {
    if (job.source === 'FILE' && 'file' in job) { setFileJobs((current) => current.filter((item) => item.id !== job.id)); return; }
    await cancelJob(job);
  }

  async function deleteMedia(item: CinemaMediaRecord) {
    setActionError('');
    setDeletingMediaId(item.id);
    try {
      await cinemaApi.deleteMedia(token, item.id);
      await onRefresh();
      onToast(`Đã xoá “${item.label}” khỏi thư viện.`, 'success');
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Không xoá được video.';
      setActionError(message);
      onToast(message, 'error');
    } finally {
      setDeletingMediaId(null);
    }
  }

  function requestDelete(item: CinemaMediaRecord) {
    onRequestConfirm(`Xoá video “${item.label}” khỏi thư viện?`, () => void deleteMedia(item));
  }

  const jobs: LibraryJob[] = [...remoteJobs, ...fileJobs];
  useEffect(() => {
    onActiveJobCount(jobs.filter((job) => job.state !== 'FAILED').length);
  }, [fileJobs, onActiveJobCount, remoteJobs]);
  return <section className="cinema-card" data-p3="library" data-testid="cinema-library">
    <div className="cinema-p3-head"><div><span className="eyebrow">THƯ VIỆN</span><h2>Video</h2></div><span className="cinema-p3-pill mute">{media.length} VIDEO</span></div>
    <form className="cinema-p3-block" onSubmit={(event) => void addLink(event)}>
      <label className="cinema-p3-label" htmlFor="cinema-video-url">Gắn link video</label>
      <div className="cinema-p3-add-grid">
        <input id="cinema-video-url" className={`cinema-p3-input ${linkError ? 'is-invalid' : ''}`} aria-invalid={Boolean(linkError)} aria-describedby={linkError ? 'cinema-link-error' : 'cinema-link-help'}
          placeholder="https://…/video.mp4" value={url} onChange={(event) => { setUrl(event.target.value); setLinkError(''); }} />
        <button className="cinema-p3-btn primary" type="submit" disabled={busyLink}>Thêm link</button>
      </div>
      {linkError ? <p id="cinema-link-error" className="cinema-p3-error" role="alert">{linkError}</p>
        : <p id="cinema-link-help" className="cinema-p3-help">Link YouTube hoặc Google Drive phát trực tiếp và cần mạng ổn định khi live. Link .mp4 / .webm được tải về máy trước khi phát.</p>}
    </form>
    <div className="cinema-p3-or"><span>HOẶC</span></div>
    <div className="cinema-p3-file-row">
      <button type="button" className="cinema-p3-btn" onClick={() => fileInput.current?.click()}>Mở từ máy…</button>
      <input ref={fileInput} className="sr-only" type="file" multiple accept="video/mp4,video/webm,.mp4,.webm" aria-label="Chọn video từ máy" onChange={(event) => {
        if (event.currentTarget.files) addFiles(event.currentTarget.files);
        event.currentTarget.value = '';
      }} />
      <p className="cinema-p3-help">MP4 / WebM, tối đa 10 GB. Chọn được nhiều file.</p>
    </div>
    {actionError && <p className="cinema-p3-error" role="alert">{actionError}</p>}
    {jobs.length > 0 && <div className="cinema-p3-block">
      <span className="cinema-p3-label">Đang thêm · {jobs.length}</span>
      <ul className="cinema-p3-jobs">
        {jobs.map((job) => {
          const failed = job.state === 'FAILED';
          const downloading = job.state === 'DOWNLOADING';
          const totalBytes = job.totalBytes;
          const percent = totalBytes ? Math.min(100, Math.round(job.receivedBytes / totalBytes * 100)) : 0;
          const status = failed ? job.error ?? 'Không tải được video.' : job.state === 'QUEUED' ? 'Đang chờ' : job.source === 'LINK'
            ? job.state === 'PROBING' ? 'Đang kiểm tra codec…' : `Link · ${formatBytes(job.receivedBytes)}${totalBytes ? ` / ${formatBytes(totalBytes)} · ${percent}%` : ''}`
            : `Từ máy · ${formatBytes(job.receivedBytes)} / ${formatBytes(job.totalBytes ?? 0)} · ${percent}%`;
          return <li className={`cinema-p3-job ${failed ? 'is-failed' : ''} ${downloading && !totalBytes ? 'is-indeterminate' : ''}`} key={job.id} data-testid="cinema-media-job" data-source={job.source} data-status={job.state}>
            <b title={job.fileName}>{job.fileName}</b>
            <div className="cinema-p3-row-actions">
              {failed ? <><button type="button" className="cinema-p3-btn ghost" onClick={() => void retryJob(job)}>Thử lại</button><button type="button" className="cinema-p3-btn ghost" aria-label={`Xoá ${job.fileName}`} onClick={() => void removeFailed(job)}>Xoá</button></>
                : <button type="button" className="cinema-p3-btn ghost" onClick={() => void cancelJob(job)}>Huỷ</button>}
            </div>
            <small>{status}</small>
            {!failed && <div className="cinema-p3-job-progress" aria-label={`Tiến độ ${percent}%`}><i style={totalBytes ? { width: `${percent}%` } : undefined} /></div>}
          </li>;
        })}
      </ul>
    </div>}
    <div className="cinema-p3-block">
      <span className="cinema-p3-label">Trong thư viện</span>
      <p className="cinema-p3-help">Chỉ video đã có trên máy mới đặt làm nền; khuyến nghị video nền ≤720p. Video YouTube/Drive phát trực tiếp nên phụ thuộc mạng khi live.</p>
      {media.length > 0 ? <ul className="cinema-p3-media">
        {media.map((item) => {
          const selected = item.id === selectedMediaId;
          const source = (item as CinemaMediaRecord & { source?: 'FILE' | 'LINK' }).source ?? (item.id.includes('link') ? 'LINK' : 'FILE');
          const local = item.kind === 'LOCAL';
          const kindLabel = item.kind === 'YOUTUBE' ? 'YouTube' : item.kind === 'DRIVE' ? 'Google Drive' : source === 'LINK' ? 'Link đã tải' : 'Từ máy';
          const formatLabel = item.kind === 'YOUTUBE' ? 'YouTube' : item.kind === 'DRIVE' ? 'Google Drive' : item.mimeType === 'video/mp4' ? 'MP4' : 'WebM';
          return <li className={`cinema-p3-mrow ${selected ? 'is-selected' : ''}`} key={item.id} data-testid="cinema-media-row">
            <span className="cinema-p3-source">{kindLabel}</span>
            <div><b title={item.label}>{item.label}</b><small>{formatLabel} · {mediaDuration(item.durationMs)}{local ? ` · ${item.videoCodec ?? 'codec chưa rõ'}` : ''}</small>
              {!local && <small className="cinema-warning">Phát trực tiếp, cần mạng ổn định.</small>}
              {item.warning && <small className="cinema-warning">{item.warning}</small>}</div>
            <div className="cinema-p3-row-actions">
              <button type="button" className={`cinema-p3-btn ${selected ? '' : 'ghost'}`} disabled={!canControl} title={!canControl ? 'Chỉ chọn được video khi có mã quản trị và Cinema đang hoạt động.' : undefined}
                onClick={() => onSelect({ type: 'SELECT', mediaId: item.id })}>{selected ? 'Đang chọn' : 'Chọn'}</button>
              <button type="button" className="cinema-p3-btn ghost" aria-label={`Xoá video ${item.label}`}
                disabled={!canControl || playingMediaId === item.id || deletingMediaId === item.id}
                title={playingMediaId === item.id ? 'Không thể xoá video đang phát.' : !canControl ? 'Chỉ xoá được video khi có mã quản trị và Cinema đang hoạt động.' : undefined}
                onClick={() => requestDelete(item)}>{deletingMediaId === item.id ? 'Đang xoá…' : 'Xoá'}</button>
              <button type="button" className={`cinema-p3-btn ${backgroundMediaId === item.id ? '' : 'ghost'}`}
                aria-label={backgroundMediaId === item.id ? `Bỏ video nền ${item.label}` : `Đặt ${item.label} làm video nền`}
                disabled={!canControl || (!local && backgroundMediaId !== item.id)}
                title={!canControl ? 'Chỉ đổi video nền khi có mã quản trị và Cinema đang hoạt động.' : !local && backgroundMediaId !== item.id ? 'Chỉ video local mới dùng làm nền.' : 'Video local phát lặp khi chờ. Khuyến nghị ≤720p.'}
                onClick={() => onSetBackground(backgroundMediaId === item.id ? null : item.id)}>
                {backgroundMediaId === item.id ? 'Bỏ nền' : 'Đặt làm nền'}
              </button>
            </div>
          </li>;
        })}
      </ul> : <p className="cinema-empty">Thư viện chưa có video.</p>}
    </div>
  </section>;
}
