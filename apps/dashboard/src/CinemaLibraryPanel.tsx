import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { CinemaMediaJob, CinemaMediaRecord, CinemaMediaUsage } from '@quiz/contracts';
import { cinemaApi, type CinemaMediaCommandInput } from './cinemaApi';
import { formatBytes, remoteCinemaMediaKind, validateCinemaMediaUrl } from './p3Ui';
import { CINEMA_VIDEO_PROBE_UNKNOWN_MESSAGE, CINEMA_VIDEO_PLAYBACK_WARNING, type CinemaVideoProbeResult } from './cinemaVideoProbe';

type FileJob = {
  id: string;
  source: 'FILE';
  usage: CinemaMediaUsage;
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
  videoProbeStatuses,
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
  videoProbeStatuses?: Record<string, CinemaVideoProbeResult | 'checking'>;
}) {
  const playbackFileInput = useRef<HTMLInputElement>(null);
  const backgroundFileInput = useRef<HTMLInputElement>(null);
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
          }, controller.signal, job.usage);
          setFileJobs((current) => current.filter((item) => item.id !== job.id));
          onToast(`Đã thêm “${added.label}” vào mục ${job.usage === 'BACKGROUND' ? 'video nền' : 'video phát'}.`);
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

  const addFiles = (files: FileList | File[], usage: CinemaMediaUsage) => {
    const accepted: FileJob[] = [];
    const invalid: FileJob[] = [];
    for (const file of Array.from(files)) {
      const job: FileJob = { id: `file-${crypto.randomUUID()}`, source: 'FILE', usage, fileName: file.name, file, state: 'QUEUED', receivedBytes: 0, totalBytes: file.size, error: '' };
      if (!/\.(mp4|webm)$/iu.test(file.name)) invalid.push({ ...job, state: 'FAILED', error: 'Chỉ nhận video .mp4 hoặc .webm.' });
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
  const playbackJobs = jobs.filter((job) => !('file' in job) || job.usage === 'PLAYBACK');
  const backgroundJobs = fileJobs.filter((job) => job.usage === 'BACKGROUND');
  const playbackMedia = media.filter((item) => item.usage === 'PLAYBACK');
  const backgroundMedia = media.filter((item) => item.usage === 'BACKGROUND');
  useEffect(() => {
    onActiveJobCount(jobs.filter((job) => job.state !== 'FAILED').length);
  }, [fileJobs, onActiveJobCount, remoteJobs]);

  function renderJobs(items: LibraryJob[]) {
    if (!items.length) return null;
    return <div className="cinema-p3-block">
      <span className="cinema-p3-label">Đang thêm · {items.length}</span>
      <ul className="cinema-p3-jobs">
        {items.map((job) => {
          const failed = job.state === 'FAILED';
          const downloading = job.state === 'DOWNLOADING';
          const totalBytes = job.totalBytes;
          const percent = totalBytes ? Math.min(100, Math.round(job.receivedBytes / totalBytes * 100)) : 0;
          const status = failed ? job.error ?? 'Không tải được video.' : job.state === 'QUEUED' ? 'Đang chờ' : job.source === 'LINK'
            ? job.state === 'PROBING' ? 'Đang kiểm tra codec…' : `Link · ${formatBytes(job.receivedBytes)}${totalBytes ? ` / ${formatBytes(totalBytes)} · ${percent}%` : ''}`
            : `Từ máy · ${formatBytes(job.receivedBytes)} / ${formatBytes(job.totalBytes ?? 0)} · ${percent}%`;
          return <li className={`cinema-p3-job ${failed ? 'is-failed' : ''} ${downloading && !totalBytes ? 'is-indeterminate' : ''}`} key={job.id} data-testid="cinema-media-job" data-source={job.source} data-status={job.state} data-usage={'file' in job ? job.usage : 'PLAYBACK'}>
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
    </div>;
  }

  return <section className="cinema-card" data-p3="library" data-testid="cinema-library">
    <div className="cinema-p3-head"><div><span className="eyebrow">THƯ VIỆN</span><h2 className="cinema-p3-library-title">Video phát</h2></div><span className="cinema-p3-pill mute">{playbackMedia.length} VIDEO</span></div>
    {actionError && <p className="cinema-p3-error" role="alert">{actionError}</p>}

    <section className="cinema-p3-library-section" data-testid="cinema-playback-library">
      <form className="cinema-p3-block" onSubmit={(event) => void addLink(event)}>
        <label className="cinema-p3-label" htmlFor="cinema-video-url">Gắn link video</label>
        <div className="cinema-p3-add-grid">
          <input id="cinema-video-url" className={`cinema-p3-input ${linkError ? 'is-invalid' : ''}`} aria-invalid={Boolean(linkError)} aria-describedby={linkError ? 'cinema-link-error' : 'cinema-link-help'}
            placeholder="https://…/video.mp4" value={url} onChange={(event) => { setUrl(event.target.value); setLinkError(''); }} />
          <button className="cinema-p3-btn primary" type="submit" disabled={busyLink}>Thêm link</button>
        </div>
        {linkError ? <p id="cinema-link-error" className="cinema-p3-error" role="alert">{linkError}</p>
          : <p id="cinema-link-help" className="cinema-p3-help">Link YouTube hoặc Google Drive phát trực tiếp và cần mạng ổn định khi live. Link .mp4 / .webm được tải về máy trước khi phát · tối đa 10 GB.</p>}
      </form>
      <div className="cinema-p3-or"><span>HOẶC</span></div>
      <div className="cinema-p3-file-row">
        <button type="button" className="cinema-p3-btn" onClick={() => playbackFileInput.current?.click()}>Mở từ máy…</button>
        <input ref={playbackFileInput} id="cinema-playback-file-input" className="sr-only" type="file" multiple accept="video/mp4,video/webm,.mp4,.webm" aria-label="Chọn video phát từ máy" onChange={(event) => {
          if (event.currentTarget.files) addFiles(event.currentTarget.files, 'PLAYBACK');
          event.currentTarget.value = '';
        }} />
        <p className="cinema-p3-help">MP4 / WebM · tối đa theo dung lượng ổ trống. Chọn được nhiều file.</p>
      </div>
      {renderJobs(playbackJobs)}
      {playbackMedia.length > 0 ? <ul className="cinema-p3-media">
        {playbackMedia.map((item) => {
          const selected = item.id === selectedMediaId;
          const source = (item as CinemaMediaRecord & { source?: 'FILE' | 'LINK' }).source ?? (item.id.includes('link') ? 'LINK' : 'FILE');
          const local = item.kind === 'LOCAL';
          const kindLabel = item.kind === 'YOUTUBE' ? 'YouTube' : item.kind === 'DRIVE' ? 'Drive' : source === 'LINK' ? 'Link đã tải' : 'Từ máy';
          const formatLabel = item.kind === 'YOUTUBE' ? 'YouTube' : item.kind === 'DRIVE' ? 'Google Drive' : item.mimeType === 'video/mp4' ? 'MP4' : 'WebM';
          return <li className={`cinema-p3-mrow ${selected ? 'is-selected' : ''}`} key={item.id} data-testid="cinema-media-row" data-usage="PLAYBACK" data-video-probe-status={local ? videoProbeStatuses?.[item.id] ?? 'unchecked' : 'ignored'}>
            <span className="cinema-p3-source">{kindLabel}</span>
            <div><b title={item.label}>{item.label}</b><small>{formatLabel} · {mediaDuration(item.durationMs)}{local ? ` · ${item.videoCodec ?? 'codec chưa rõ'}` : ''}</small>
              {!local && <small className="cinema-warning">Phát trực tiếp, cần mạng ổn định.</small>}
              {item.warning && <small className="cinema-warning">{item.warning}</small>}
              {local && videoProbeStatuses?.[item.id] === 'unplayable' && <small className="cinema-video-probe-warning" role="alert">{CINEMA_VIDEO_PLAYBACK_WARNING}</small>}
              {local && videoProbeStatuses?.[item.id] === 'unknown' && <small className="cinema-video-probe-unknown" role="status">{CINEMA_VIDEO_PROBE_UNKNOWN_MESSAGE}</small>}
            </div>
            <div className="cinema-p3-row-actions">
              <button type="button" className={`cinema-p3-btn ${selected ? '' : 'ghost'}`} disabled={!canControl} title={!canControl ? 'Chỉ chọn được video khi có mã quản trị và Cinema đang hoạt động.' : undefined}
                onClick={() => onSelect({ type: 'SELECT', mediaId: item.id })}>{selected ? 'Đang chọn' : 'Chọn'}</button>
              <button type="button" className="cinema-p3-btn ghost" aria-label={`Xoá video ${item.label}`}
                disabled={!canControl || playingMediaId === item.id || deletingMediaId === item.id}
                title={playingMediaId === item.id ? 'Không thể xoá video đang phát.' : !canControl ? 'Chỉ xoá được video khi có mã quản trị và Cinema đang hoạt động.' : undefined}
                onClick={() => requestDelete(item)}>{deletingMediaId === item.id ? 'Đang xoá…' : 'Xoá'}</button>
            </div>
          </li>;
        })}
      </ul> : <p className="cinema-empty">Thư viện chưa có video phát.</p>}
    </section>

    <section className="cinema-p3-library-section cinema-p3-background-section" data-testid="cinema-background-library">
      <h3 className="cinema-p3-library-title">Video nền</h3>
      <div className="cinema-p3-file-row">
        <button type="button" className="cinema-p3-btn" onClick={() => backgroundFileInput.current?.click()}>Thêm video nền từ máy…</button>
        <input ref={backgroundFileInput} id="cinema-background-file-input" className="sr-only" type="file" multiple accept="video/mp4,video/webm,.mp4,.webm" aria-label="Chọn video nền từ máy" onChange={(event) => {
          if (event.currentTarget.files) addFiles(event.currentTarget.files, 'BACKGROUND');
          event.currentTarget.value = '';
        }} />
      </div>
      <p className="cinema-p3-help">MP4 / WebM · tối đa theo dung lượng ổ trống.</p>
      <p className="cinema-p3-help">Phát lặp, tắt tiếng khi chờ. Khuyến nghị ≤720p.</p>
      {renderJobs(backgroundJobs)}
      {backgroundMedia.length > 0 ? <ul className="cinema-p3-media">
        {backgroundMedia.map((item) => {
          const active = item.id === backgroundMediaId;
          const formatLabel = item.mimeType === 'video/mp4' ? 'MP4' : 'WebM';
          const failed = videoProbeStatuses?.[item.id] === 'unplayable';
          return <li className={`cinema-p3-mrow ${active ? 'is-selected' : ''}`} key={item.id} data-testid="cinema-background-row" data-usage="BACKGROUND" data-video-probe-status={videoProbeStatuses?.[item.id] ?? 'unchecked'}>
            <span className="cinema-p3-source">Từ máy</span>
            <div><b title={item.label}>{item.label}</b><small>{formatLabel} · {mediaDuration(item.durationMs)} · {item.videoCodec ?? 'codec chưa rõ'}</small>
              {failed && <small className="cinema-video-probe-warning" role="alert">{CINEMA_VIDEO_PLAYBACK_WARNING}</small>}
              {videoProbeStatuses?.[item.id] === 'unknown' && <small className="cinema-video-probe-unknown" role="status">{CINEMA_VIDEO_PROBE_UNKNOWN_MESSAGE}</small>}
            </div>
            <div className="cinema-p3-row-actions">
              {active && <span className={`cinema-p3-pill ${failed ? 'bad' : 'ok'}`} aria-label={failed ? 'Video nền không phát được' : 'Video nền đang dùng'}>{failed ? 'KHÔNG PHÁT ĐƯỢC' : 'ĐANG DÙNG'}</span>}
              <button type="button" className={`cinema-p3-btn ${active ? '' : 'ghost'}`} aria-label={active ? `Bỏ video nền ${item.label}` : `Dùng ${item.label} làm video nền`}
                disabled={!canControl} title={!canControl ? 'Chỉ đổi video nền khi có mã quản trị và Cinema đang hoạt động.' : 'Video nền phát lặp, tắt tiếng khi chờ.'}
                onClick={() => onSetBackground(active ? null : item.id)}>{active ? 'Bỏ nền' : 'Dùng làm nền'}</button>
              <button type="button" className="cinema-p3-btn ghost" aria-label={`Xoá video nền ${item.label}`}
                disabled={!canControl || playingMediaId === item.id || deletingMediaId === item.id}
                title={playingMediaId === item.id ? 'Không thể xoá video đang phát.' : !canControl ? 'Chỉ xoá được video khi có mã quản trị và Cinema đang hoạt động.' : undefined}
                onClick={() => requestDelete(item)}>{deletingMediaId === item.id ? 'Đang xoá…' : 'Xoá'}</button>
            </div>
          </li>;
        })}
      </ul> : <p className="cinema-empty" data-testid="cinema-background-empty">Chưa có video nền · màn chiếu dùng ảnh sảnh</p>}
    </section>
  </section>;
}
