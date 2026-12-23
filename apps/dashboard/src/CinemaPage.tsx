import { useCallback, useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { CINEMA_WAITING_MUSIC_TRACKS, DEFAULT_CINEMA_HYPE_LED } from '@quiz/contracts';
import type { AdminSnapshot, CinemaAudioCommand, CinemaCrowdVariant, CinemaFxSettings, CinemaHypeLedSettings, CinemaMediaBeatsResponse, CinemaMediaRecord, CinemaSeatPaceSettings, CinemaWaitingMusicTrackId, ConnectionStatus, McDirectorState } from '@quiz/contracts';
import { ApiError, shouldMarkCinemaPushSeen } from './api/client';
import type { CinemaWsUpdate, DashboardClient, McVoiceStatusCode, SocketStatus } from './api/client';
import { cinemaApi, type CinemaLikeLeader, type CinemaMediaCommandInput, type CinemaStateResponse } from './cinemaApi';
import './cinema.css';
import './cinemaP3.css';
import { CinemaLibraryPanel } from './CinemaLibraryPanel';
import { CinemaConfirmDialog } from './CinemaConfirmDialog';
import { CinemaMcPanel } from './CinemaMcPanel';
import { CinemaPollPanel } from './CinemaPollPanel';
import { LoadBoard } from './load/LoadBoard';
import { useLoadBoard } from './load/useLoadBoard';
import { cinemaPageStatus } from './p3Ui';
import { sendWithSingleStaleRevisionRetry } from './cinemaCommand';
import { cinemaMediaPositionAt, formatCinemaPlaybackTime } from './cinemaPlayback';
import { cinemaBeatStatusMessage, cinemaMusicPreviewClockMs } from './cinemaMusicPreview';
import { cinemaAutomaticProbeCandidates, cinemaPreviewSource, CINEMA_VIDEO_PROBE_UNKNOWN_MESSAGE, CINEMA_VIDEO_PLAYBACK_WARNING, createCinemaVideoProbeSession, type CinemaVideoProbePriority, type CinemaVideoProbeResult } from './cinemaVideoProbe';
import { buildCommandEnvelope } from './logic';
import { displayTikTokUsername, isValidTikTokUsername } from './tiktokSessionLogic';
import { mcVoiceStatusPresentation } from './mcVoiceStatus';
import { CINEMA_LED_COLORS, cinemaLedTapPeriodMs, ledFrame, ledStickFrame } from '../../overlay/src/cinema/ledShow';
import { CinemaReadTimeoutError } from '../../overlay/src/cinema/cinemaReadTimeout';
import { runSingleFlight, type SingleFlightSlot } from './cinemaSingleFlight';

function dateTimeLocal(value: number) {
  const date = new Date(value - new Date().getTimezoneOffset() * 60_000);
  return date.toISOString().slice(0, 16);
}

function formatAudioTime(milliseconds: number | null | undefined) {
  if (milliseconds === null || milliseconds === undefined || !Number.isFinite(milliseconds)) return '--:--';
  const seconds = Math.floor(Math.max(0, milliseconds) / 1_000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function cinemaConnectionErrorMessage(error: unknown) {
  if (error instanceof TypeError) return 'Mất kết nối mạng hoặc máy chủ chưa phản hồi.';
  return error instanceof Error ? error.message : 'Không rõ nguyên nhân.';
}

const CINEMA_TABS = [
  { id: 'mc', label: 'MC' },
  { id: 'video', label: 'Video' },
  { id: 'atmosphere', label: 'Không khí' },
  { id: 'audience', label: 'Khán giả' },
  { id: 'system', label: 'Hệ thống' },
] as const;
type CinemaTabId = typeof CINEMA_TABS[number]['id'];
type PendingTikTokSwitch = { username: string; sessionId: string | null };
const SHOW_CINEMA_TIKTOK_SOURCE_CONTROL = import.meta.env.VITE_CINEMA_TIKTOK_SOURCE_CONTROL !== 'false';
const cinemaVideoProbeSessions = new WeakMap<Document, ReturnType<typeof createCinemaVideoProbeSession>>();

function cinemaVideoProbeSessionForPage() {
  const current = cinemaVideoProbeSessions.get(document);
  if (current) return current;
  const session = createCinemaVideoProbeSession();
  cinemaVideoProbeSessions.set(document, session);
  return session;
}

function storedCinemaTab(): CinemaTabId {
  try {
    const stored = localStorage.getItem('quiz.cinemaTab');
    return CINEMA_TABS.some((tab) => tab.id === stored) ? stored as CinemaTabId : 'mc';
  } catch { return 'mc'; }
}

function scheduledTimeLabel(timestamp: number) {
  return new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false }).format(timestamp);
}

function MutedPreview({ state, media, probeStatus }: { state: CinemaStateResponse | null; media: CinemaMediaRecord | null; probeStatus?: CinemaVideoProbeResult | 'checking' }) {
  const playbackState = state?.cinema.media.state;
  const isPlayingOnLive = playbackState === 'PLAYING';
  const canPreview = Boolean(media && ['READY', 'PAUSED', 'ENDED'].includes(playbackState ?? ''));
  const previewSource = media ? cinemaPreviewSource(media) : '';
  return <div className="cinema-preview" data-testid="cinema-preview">
    {isPlayingOnLive ? <div className="cinema-preview-empty"><span>FFA AWARDS</span><b>MÀN CHIẾU</b><small>ĐANG CHIẾU TRÊN LIVE · xem trực tiếp trên live</small></div>
      : !canPreview ? <div className="cinema-preview-empty"><span>FFA AWARDS</span><b>MÀN CHIẾU</b><small>{media ? 'Video chưa sẵn sàng để kiểm trước.' : 'Chọn hoặc nhập một video để xem kiểm trước.'}</small></div>
        : media?.kind === 'YOUTUBE' ? <iframe key={media.id} src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(media.remoteId)}?playsinline=1&mute=1`}
      title={`Preview YouTube: ${media.label}`} allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
        : media ? <video key={media.id} src={previewSource} muted playsInline controls preload="metadata" aria-label="Video kiểm trước tắt tiếng" /> : null}
    {media?.kind === 'LOCAL' && probeStatus === 'unplayable' && <div className="cinema-video-probe-preview-error" role="alert">{CINEMA_VIDEO_PLAYBACK_WARNING}</div>}
    {media?.kind === 'LOCAL' && probeStatus === 'unknown' && <div className="cinema-video-probe-preview-unknown" role="status">{CINEMA_VIDEO_PROBE_UNKNOWN_MESSAGE}</div>}
    <span className="cinema-muted-badge">KIỂM TRƯỚC · TẮT TIẾNG · không lên live</span>
  </div>;
}

export function CinemaPage({ token, client, snapshot, isMock }: { token: string; client: DashboardClient; snapshot: AdminSnapshot | null; isMock: boolean }) {
  const [state, setState] = useState<CinemaStateResponse | null>(null);
  const [readWarning, setReadWarning] = useState(false);
  const cinemaStateRef = useRef<CinemaStateResponse | null>(null);
  const [hypeLedDraft, setHypeLedDraft] = useState<CinemaHypeLedSettings | null>(null);
  const hypeLedDraftRef = useRef<CinemaHypeLedSettings>(DEFAULT_CINEMA_HYPE_LED);
  const hypeLedPendingRef = useRef(0);
  const hypeLedQueueRef = useRef<Promise<void>>(Promise.resolve());
  const hypeLedTapTimesRef = useRef<number[]>([]);
  const [ledPanelOpen, setLedPanelOpen] = useState(false);
  const [ledBrightnessDraft, setLedBrightnessDraft] = useState<number | null>(null);
  const [ledTapMessage, setLedTapMessage] = useState('');
  const [ledPreviewReducedMotion, setLedPreviewReducedMotion] = useState(false);
  const [media, setMedia] = useState<CinemaMediaRecord[]>([]);
  const [mediaBeatPreview, setMediaBeatPreview] = useState<{ mediaId: string; beats: CinemaMediaBeatsResponse } | null>(null);
  const [mediaHasLoaded, setMediaHasLoaded] = useState(false);
  const mediaHasLoadedRef = useRef(false);
  const knownMediaIdsRef = useRef(new Set<string>());
  const pendingNewLocalMediaIdsRef = useRef(new Set<string>());
  const automaticProbeAttemptedIdsRef = useRef(new Set<string>());
  const updateMediaList = useCallback((nextMedia: CinemaMediaRecord[]) => {
    if (!mediaHasLoadedRef.current) {
      mediaHasLoadedRef.current = true;
      knownMediaIdsRef.current = new Set(nextMedia.map((item) => item.id));
      setMediaHasLoaded(true);
    } else {
      for (const item of nextMedia) {
        if (knownMediaIdsRef.current.has(item.id)) continue;
        knownMediaIdsRef.current.add(item.id);
        if (item.kind === 'LOCAL') pendingNewLocalMediaIdsRef.current.add(item.id);
      }
    }
    setMedia(nextMedia);
  }, []);
  const [videoProbeStatuses, setVideoProbeStatuses] = useState<Record<string, CinemaVideoProbeResult | 'checking'>>({});
  const videoProbeSessionRef = useRef<ReturnType<typeof createCinemaVideoProbeSession> | null>(null);
  if (!videoProbeSessionRef.current) videoProbeSessionRef.current = cinemaVideoProbeSessionForPage();
  const checkLocalVideo = useCallback((item: CinemaMediaRecord, options: { priority: CinemaVideoProbePriority; force?: boolean }) => {
    if (item.kind !== 'LOCAL') return Promise.resolve('unknown' as const);
    const priority = options.priority;
    const session = videoProbeSessionRef.current!;
    if (priority === 'manual') automaticProbeAttemptedIdsRef.current.add(item.id);
    if (!session.has(item.id) || options.force) setVideoProbeStatuses((current) => ({ ...current, [item.id]: 'checking' }));
    const check = session.check(item.id, cinemaPreviewSource(item), options);
    void check.then((result) => setVideoProbeStatuses((current) => {
      if (result === 'unknown' && priority === 'automatic') {
        if (!(item.id in current)) return current;
        const next = { ...current };
        delete next[item.id];
        return next;
      }
      return { ...current, [item.id]: result };
    }));
    return check;
  }, []);
  const [mediaJobs, setMediaJobs] = useState<NonNullable<Awaited<ReturnType<typeof cinemaApi.listMedia>>['jobs']>>([]);
  const [scheduleValue, setScheduleValue] = useState(() => dateTimeLocal(Date.now() + 10_000));
  const [seekValue, setSeekValue] = useState(0);
  const [clockNowServerMs, setClockNowServerMs] = useState(() => Date.now());
  const serverClockAnchorRef = useRef({ serverTimeMs: clockNowServerMs, monotonicMs: performance.now() });
  const seekDraggingRef = useRef(false);
  const seekHoldUntilRef = useRef(0);
  const [busy, setBusy] = useState(false);
  const refreshInFlightRef = useRef<SingleFlightSlot<void>>({ current: null, queued: null });
  const [message, setMessage] = useState('');
  const [dimDraft, setDimDraft] = useState<number | null>(null);
  const lastSentDim = useRef<number | null>(null);
  const [mainVideoVolumeDraft, setMainVideoVolumeDraft] = useState<number | null>(null);
  const mainVideoVolumeDraftRef = useRef<number | null>(null);
  const mainVideoVolumeDraggingRef = useRef(false);
  const mainVideoVolumeCommitTimerRef = useRef<number | null>(null);
  const mainVideoVolumeLastSentAtRef = useRef(0);
  const mainVideoVolumeRequestInFlightRef = useRef(false);
  const [likeLeaders, setLikeLeaders] = useState<CinemaLikeLeader[]>([]);
  const [seatPaceDraft, setSeatPaceDraft] = useState<CinemaSeatPaceSettings | null>(null);
  const [likeCountsApproximate, setLikeCountsApproximate] = useState(true);
  const [activeTab, setActiveTab] = useState<CinemaTabId>(storedCinemaTab);
  const [mcVoiceStatus, setMcVoiceStatus] = useState<McVoiceStatusCode>('CHECKING');
  const [activeJobCount, setActiveJobCount] = useState(0);
  const [cinemaSocketStatus, setCinemaSocketStatus] = useState<SocketStatus>('disconnected');
  const [confirmBody, setConfirmBody] = useState<string | null>(null);
  const confirmActionRef = useRef<(() => void) | null>(null);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const cinemaSocketStatusRef = useRef<SocketStatus>('disconnected');
  const cinemaPushSeenRef = useRef(false);
  const cinemaUnavailableSinceRef = useRef(Date.now());
  const cinemaStatePushAtRef = useRef(0);
  const cinemaAdminPushAtRef = useRef(0);
  const cinemaStateRevisionRef = useRef(-1);
  const cinemaAdminRevisionRef = useRef(-1);
  const refreshSequenceRef = useRef(0);
  const [messageKind, setMessageKind] = useState<'success' | 'error' | 'info'>('success');
  const [tiktokUsername, setTikTokUsername] = useState(() => {
    if (snapshot?.config.mode === 'TIKTOK' && snapshot.config.tiktokUsername) return snapshot.config.tiktokUsername;
    try { return localStorage.getItem('quiz.tiktokUsername') ?? ''; } catch { return ''; }
  });
  const [tiktokStatus, setTikTokStatus] = useState<ConnectionStatus | 'IN_USE'>(() => {
    const p3Connection = cinemaApi.getP3LiveConnection();
    return p3Connection?.status ?? (snapshot?.config.mode === 'TIKTOK' ? snapshot.live.status : 'DISCONNECTED');
  });
  const [activeTikTokUsername, setActiveTikTokUsername] = useState(() => {
    const p3Connection = cinemaApi.getP3LiveConnection();
    return p3Connection?.username ?? (snapshot?.config.mode === 'TIKTOK' ? snapshot.config.tiktokUsername ?? null : null);
  });
  const [pendingTikTokSwitch, setPendingTikTokSwitch] = useState<PendingTikTokSwitch | null>(null);
  const toastTimer = useRef<number | null>(null);
  const isP3Mock = isMock && new URLSearchParams(location.search).get('p3') !== null;
  const mcVoicePresentation = mcVoiceStatusPresentation(mcVoiceStatus);

  const acceptCinemaState = useCallback((next: CinemaStateResponse, receivedAtMs = Date.now()) => {
    const monotonicMs = performance.now();
    const serverTimeMs = next.serverTimeMs + Math.max(0, Date.now() - receivedAtMs);
    serverClockAnchorRef.current = { serverTimeMs, monotonicMs };
    cinemaStateRef.current = next;
    if (hypeLedPendingRef.current === 0) hypeLedDraftRef.current = next.cinema.hypeLed ?? DEFAULT_CINEMA_HYPE_LED;
    setClockNowServerMs(serverTimeMs);
    setState(next);
    if (!seekDraggingRef.current && monotonicMs >= seekHoldUntilRef.current) {
      setSeekValue(cinemaMediaPositionAt(next.cinema.media, serverTimeMs));
    }
  }, []);
  const notify = useCallback((text: string, kind: 'success' | 'error' | 'info' = 'success') => {
    setMessage(text);
    setMessageKind(kind);
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    toastTimer.current = kind === 'error' ? null : window.setTimeout(() => setMessage(''), 4_000);
  }, []);
  useEffect(() => () => {
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    if (mainVideoVolumeCommitTimerRef.current !== null) window.clearTimeout(mainVideoVolumeCommitTimerRef.current);
  }, []);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setLedPreviewReducedMotion(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    try { localStorage.setItem('quiz.cinemaTab', activeTab); } catch { /* Storage may be disabled in an embedded browser. */ }
  }, [activeTab]);
  useEffect(() => {
    if (activeTab !== 'mc') return;
    let active = true;
    let requestInFlight = false;
    let checkingRetries = 0;
    let checkingRetryTimeout: number | null = null;
    const clearCheckingRetry = () => {
      if (checkingRetryTimeout === null) return;
      window.clearTimeout(checkingRetryTimeout);
      checkingRetryTimeout = null;
    };
    const refreshMcVoiceStatus = async () => {
      if (!active || document.visibilityState !== 'visible' || requestInFlight) return;
      requestInFlight = true;
      try {
        const preflight = await client.getPreflight(token, { includeMcVoiceStatus: true });
        if (!active) return;
        const status = preflight.mcVoiceStatus ?? 'UNREACHABLE';
        setMcVoiceStatus(status);
        if (status === 'CHECKING') {
          if (checkingRetryTimeout === null && checkingRetries < 10) {
            checkingRetries += 1;
            checkingRetryTimeout = window.setTimeout(() => {
              checkingRetryTimeout = null;
              void refreshMcVoiceStatus();
            }, 2_000);
          }
        } else {
          checkingRetries = 0;
          clearCheckingRetry();
        }
      } catch {
        if (active) setMcVoiceStatus('UNREACHABLE');
        checkingRetries = 0;
        clearCheckingRetry();
      } finally {
        requestInFlight = false;
      }
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkingRetries = 0;
        void refreshMcVoiceStatus();
      }
    };
    void refreshMcVoiceStatus();
    const interval = window.setInterval(() => {
      checkingRetries = 0;
      void refreshMcVoiceStatus();
    }, 60_000);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      active = false;
      clearCheckingRetry();
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [activeTab, client, token]);
  useEffect(() => {
    const liveConnection = state?.liveConnection;
    if (liveConnection) {
      setTikTokStatus(liveConnection.status);
      setActiveTikTokUsername(liveConnection.username);
      return;
    }
    if (isP3Mock) {
      const p3Connection = cinemaApi.getP3LiveConnection();
      setTikTokStatus(p3Connection?.status ?? 'DISCONNECTED');
      setActiveTikTokUsername(p3Connection?.username ?? null);
      return;
    }
    if (snapshot?.config.mode === 'TIKTOK') {
      setTikTokStatus(snapshot.live.status);
      setActiveTikTokUsername(snapshot.config.tiktokUsername ?? null);
    } else if (state) {
      setTikTokStatus('DISCONNECTED');
      setActiveTikTokUsername(null);
    }
  }, [isP3Mock, snapshot?.config.mode, snapshot?.config.tiktokUsername, snapshot?.live.status, state?.liveConnection, state?.revision]);

  function requestConfirm(body: string, onContinue: () => void) {
    confirmActionRef.current = onContinue;
    setConfirmBody(body);
  }

  function cancelConfirm() {
    confirmActionRef.current = null;
    setConfirmBody(null);
  }

  function continueConfirm() {
    const action = confirmActionRef.current;
    cancelConfirm();
    action?.();
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    const nextIndex = (index + direction + CINEMA_TABS.length) % CINEMA_TABS.length;
    setActiveTab(CINEMA_TABS[nextIndex]!.id);
    tabButtonRefs.current[nextIndex]?.focus();
  }

  const refresh = useCallback((options: { queueIfBusy?: boolean } = {}) => runSingleFlight(refreshInFlightRef.current, async () => {
    const refreshSequence = ++refreshSequenceRef.current;
    const requestedAt = Date.now();
    try {
      const [stateResult, mediaResult, likesResult] = await Promise.allSettled([
        cinemaApi.getState(), token || isP3Mock ? cinemaApi.listMedia(token) : Promise.resolve({ media: [], jobs: [] }), cinemaApi.getTopLikes(token),
      ]);
      if (stateResult.status === 'rejected') throw stateResult.reason;
      if (mediaResult.status === 'rejected') throw mediaResult.reason;
      if (likesResult.status === 'rejected') throw likesResult.reason;
      const next = stateResult.value;
      const list = mediaResult.value;
      const likes = likesResult.value;
      if (refreshSequence !== refreshSequenceRef.current) return;
      setReadWarning(false);
      if (cinemaStatePushAtRef.current <= requestedAt) {
        acceptCinemaState(next, Date.now());
      }
      if (cinemaAdminPushAtRef.current <= requestedAt) {
        updateMediaList(list.media);
        setMediaJobs(list.jobs ?? []);
        setLikeLeaders(likes.leaders);
        setLikeCountsApproximate(likes.approximate);
      }
    } catch (error) {
      if (error instanceof CinemaReadTimeoutError || error instanceof TypeError) setReadWarning(true);
      else notify(error instanceof Error ? error.message : 'Không tải được trạng thái Cinema.', 'error');
    }
  }, { queueIfBusy: options.queueIfBusy }), [acceptCinemaState, isP3Mock, notify, token, updateMediaList]);

  useEffect(() => client.subscribeCinema?.((update: CinemaWsUpdate) => {
    if (update.kind === 'status') {
      cinemaSocketStatusRef.current = update.status;
      setCinemaSocketStatus(update.status);
      if (update.status === 'connected') cinemaUnavailableSinceRef.current = 0;
      else if (cinemaUnavailableSinceRef.current === 0) cinemaUnavailableSinceRef.current = Date.now();
      if (update.status === 'connected') {
        cinemaPushSeenRef.current = false;
        cinemaStatePushAtRef.current = 0;
        cinemaAdminPushAtRef.current = 0;
        cinemaStateRevisionRef.current = -1;
        cinemaAdminRevisionRef.current = -1;
      }
      return;
    }
    if (update.kind === 'state') {
      if (!shouldMarkCinemaPushSeen({ kind: update.kind, revision: update.payload.revision }, cinemaStateRevisionRef.current)) return;
      cinemaPushSeenRef.current = true;
      cinemaStateRevisionRef.current = update.payload.revision;
      cinemaStatePushAtRef.current = update.receivedAtMs;
      acceptCinemaState({ ...update.payload.state, revision: update.payload.revision, serverTimeMs: update.payload.serverTimeMs } as CinemaStateResponse, update.receivedAtMs);
      return;
    }
    if (update.payload.revision < cinemaAdminRevisionRef.current) return;
    cinemaAdminRevisionRef.current = update.payload.revision;
    cinemaAdminPushAtRef.current = update.receivedAtMs;
    updateMediaList(update.payload.media);
    setMediaJobs(update.payload.jobs);
    setLikeLeaders(update.payload.likes.leaders);
    setLikeCountsApproximate(update.payload.likes.approximate);
  }), [acceptCinemaState, client, updateMediaList]);

  useEffect(() => {
    if (!state) return;
    const syncSeekPosition = () => {
      const monotonicMs = performance.now();
      const anchor = serverClockAnchorRef.current;
      const nowServerMs = anchor.serverTimeMs + Math.max(0, monotonicMs - anchor.monotonicMs);
      setClockNowServerMs(nowServerMs);
      if (seekDraggingRef.current || monotonicMs < seekHoldUntilRef.current) return;
      const positionMs = cinemaMediaPositionAt(state.cinema.media, nowServerMs);
      setSeekValue((current) => current === positionMs ? current : positionMs);
    };
    syncSeekPosition();
    const timer = window.setInterval(syncSeekPosition, 200);
    return () => window.clearInterval(timer);
  }, [state]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      const disconnectedLongEnough = cinemaSocketStatusRef.current !== 'connected'
        && cinemaUnavailableSinceRef.current > 0
        && Date.now() - cinemaUnavailableSinceRef.current >= 2_000;
      if (!cinemaPushSeenRef.current || disconnectedLongEnough) void refresh();
    }, 1000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const selected = media.find((item) => item.id === state?.cinema.media.mediaId) ?? null;
  useEffect(() => {
    let active = true;
    if (!selected || selected.kind !== 'LOCAL' || selected.beatStatus !== 'READY') {
      setMediaBeatPreview(null);
      return () => { active = false; };
    }
    setMediaBeatPreview(null);
    void cinemaApi.getMediaBeats(token, selected.id).then((beats) => {
      if (active) setMediaBeatPreview({ mediaId: selected.id, beats });
    }).catch(() => {
      if (active) setMediaBeatPreview(null);
    });
    return () => { active = false; };
  }, [selected?.beatStatus, selected?.id, selected?.kind, token]);
  const hype = state?.cinema.hype ?? { enabled: false, energy: 0, partyUntilMs: null, actions: [] };
  const persistedHypeLed = state?.cinema.hypeLed ?? DEFAULT_CINEMA_HYPE_LED;
  const hypeLed = hypeLedDraft ?? persistedHypeLed;
  const visibleHypeLed = ledBrightnessDraft === null ? hypeLed : { ...hypeLed, brightnessPercent: ledBrightnessDraft };
  const previewHypeLed = ledPreviewReducedMotion ? { ...visibleHypeLed, pattern: 'STEADY' as const } : visibleHypeLed;
  const mediaState = state?.cinema.media;
  const playbackPositionMs = mediaState ? cinemaMediaPositionAt(mediaState, clockNowServerMs) : 0;
  const selectedBeats = selected && mediaBeatPreview?.mediaId === selected.id ? mediaBeatPreview.beats : null;
  const musicPreviewClockMs = visibleHypeLed.speed === 'MUSIC' && selected
    ? cinemaMusicPreviewClockMs({ beatStatus: selected.beatStatus, isPlaying: mediaState?.state === 'PLAYING', playbackPositionMs, beats: selectedBeats })
    : null;
  const ledPreviewClockMs = musicPreviewClockMs ?? clockNowServerMs;
  const ledPreviewSettings = visibleHypeLed.speed === 'MUSIC' ? { ...previewHypeLed, speed: 'NORMAL' as const, tap: null } : previewHypeLed;
  const durationLabelMs = mediaState?.durationMs !== null && mediaState?.durationMs !== undefined
    && Number.isFinite(mediaState.durationMs) && mediaState.durationMs > 0 ? mediaState.durationMs : null;
  const seekDraftActive = seekDraggingRef.current || performance.now() < seekHoldUntilRef.current;
  const backgroundMediaId = state?.cinema.background?.mediaId ?? null;
  const ledBeatStatusText = cinemaBeatStatusMessage(selected?.beatStatus);
  useEffect(() => {
    const isPlaying = mediaState?.state === 'PLAYING';
    videoProbeSessionRef.current?.setAutomaticPaused(isPlaying);
    if (!mediaHasLoaded || !mediaState || isPlaying) return;
    const candidates = cinemaAutomaticProbeCandidates(
      media,
      selected?.id ?? null,
      backgroundMediaId,
      pendingNewLocalMediaIdsRef.current,
      isPlaying,
    );
    for (const item of candidates) {
      pendingNewLocalMediaIdsRef.current.delete(item.id);
      if (automaticProbeAttemptedIdsRef.current.has(item.id)) continue;
      automaticProbeAttemptedIdsRef.current.add(item.id);
      void checkLocalVideo(item, { priority: 'automatic' });
    }
  }, [backgroundMediaId, checkLocalVideo, media, mediaHasLoaded, mediaState?.state, selected?.id]);
  const canControl = Boolean((token || isP3Mock) && state?.appMode === 'CINEMA' && !busy);
  const hypePartySecondsRemaining = hype.partyUntilMs !== null && hype.partyUntilMs > clockNowServerMs
    ? Math.ceil((hype.partyUntilMs - clockNowServerMs) / 1_000) : 0;
  const p3Fixture = cinemaApi.getP3Fixture();
  const loadView = useLoadBoard(snapshot, p3Fixture?.load ?? null);
  const mcDirector: McDirectorState = state?.cinema.mc ?? { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 };
  const initialMcText = isP3Mock && p3Fixture?.scene === 1 ? p3Fixture.mc.text ?? undefined : undefined;
  const pollState = state?.cinema.poll ?? { state: 'IDLE' as const };
  const pageStatus = cinemaPageStatus(mediaState?.state, Boolean(selected));
  const fx = state?.cinema.fx;
  const lightsOn = !fx || !state ? true : fx.lightsMode === 'MANUAL' ? fx.manualLightsOn : state.cinema.lighting !== 'PLAYING';
  const autoLightsReason = state?.cinema.lighting === 'PLAYING' ? 'đang chiếu' : state?.cinema.lighting === 'RESULT' ? 'đang hiện kết quả' : 'đang chờ';
  const audioSettings = state?.cinema.fx;
  const audioPlayback = state?.cinema.audio?.playback ?? null;
  const playingTrack = CINEMA_WAITING_MUSIC_TRACKS.find((track) => track.id === audioPlayback?.trackId);
  const audioElapsedMs = audioPlayback
    ? audioPlayback.positionMs + (audioPlayback.state === 'PLAYING' ? Math.max(0, (state?.serverTimeMs ?? Date.now()) - audioPlayback.updatedAtMs) : 0)
    : 0;
  const programIsOpen = Boolean(audioPlayback && state && state.serverTimeMs - audioPlayback.updatedAtMs <= 2_500);
  const scheduledAt = mediaState?.startsAtServerMs !== null && mediaState?.startsAtServerMs !== undefined
    && mediaState.startsAtServerMs > (state?.serverTimeMs ?? Date.now()) ? mediaState.startsAtServerMs : null;
  const liveMediaOrPoll = state?.appMode === 'CINEMA' && (mediaState?.state === 'PLAYING' || pollState.state === 'OPEN');
  const activeLinkJobs = mediaJobs.filter((job) => job.source === 'LINK' && job.state !== 'FAILED');
  const cinemaWsLabel = isMock || !cinemaPushSeenRef.current
    ? 'Không dùng (cập nhật định kỳ)'
    : cinemaSocketStatus === 'connected' ? 'Đã kết nối'
      : cinemaSocketStatus === 'connecting' ? 'Đang kết nối' : 'Mất kết nối';

  function cancelSchedule() {
    if (!mediaState || scheduledAt === null) return;
    void runCommand({ type: 'PAUSE', positionMs: mediaState.positionMs });
  }

  function playNow() {
    if (scheduledAt === null) { void runCommand({ type: 'PLAY' }); return; }
    requestConfirm(`Bỏ lịch ${scheduledTimeLabel(scheduledAt)} và phát ngay?`, () => void runCommand({ type: 'PLAY' }));
  }

  function runScheduledAction(command: CinemaMediaCommandInput) {
    if (scheduledAt === null) { void runCommand(command); return; }
    requestConfirm(`Thao tác này sẽ huỷ lịch phát ${scheduledTimeLabel(scheduledAt)}. Tiếp tục?`, () => void runCommand(command));
  }

  async function updateCrowdVariant(variant: CinemaCrowdVariant) {
    if (!state || !token) return;
    setBusy(true);
    setMessage('');
    try {
      const ack = await cinemaApi.setCrowdVariant(token, variant, state.revision);
      if (!ack.ok) throw new Error(ack.message ?? 'Không cập nhật được phương án khán giả.');
      notify(`Đã áp dụng phương án ${variant}.`);
      await refresh({ queueIfBusy: true });
    } catch (error) { notify(error instanceof Error ? error.message : 'Không cập nhật được phương án khán giả.', 'error'); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    setDimDraft(null);
    lastSentDim.current = null;
    setSeatPaceDraft(state?.seatPace ?? { vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 5, audienceChangeWindowMs: 10_000 });
  }, [state?.revision]);

  async function runCommand(command: CinemaMediaCommandInput) {
    if (!state || (!token && !isP3Mock)) return;
    setBusy(true);
    setMessage('');
    try {
      const ack = await sendWithSingleStaleRevisionRetry(
        state.revision,
        (revision) => cinemaApi.command(token, command, revision),
        () => cinemaApi.getState(),
        (fresh) => {
          acceptCinemaState(fresh, Date.now());
        },
        (error) => error instanceof ApiError && error.code === 'STALE_REVISION',
      );
      if (!ack.ok) throw new Error(ack.message ?? 'Lệnh video bị từ chối.');
      notify('Đã nhận lệnh video.');
      await refresh({ queueIfBusy: true });
    } catch (error) { notify(error instanceof Error ? error.message : 'Không thực hiện được lệnh video.', 'error'); }
    finally { setBusy(false); }
  }

  async function updateHype(enabled: boolean) {
    if (!state || (!token && !isP3Mock)) return;
    setBusy(true);
    setMessage('');
    try {
      const ack = await sendWithSingleStaleRevisionRetry(
        state.revision,
        (revision) => cinemaApi.setHype(token, enabled, revision),
        () => cinemaApi.getState(),
        (fresh) => acceptCinemaState(fresh, Date.now()),
        (error) => error instanceof ApiError && error.code === 'STALE_REVISION',
      );
      if (!ack.ok) throw new Error(ack.message ?? 'Không cập nhật được Quẩy cùng MV.');
      notify(enabled ? 'Đã bật Quẩy cùng MV.' : 'Đã tắt Quẩy cùng MV.');
      await refresh({ queueIfBusy: true });
    } catch (error) { notify(error instanceof Error ? error.message : 'Không cập nhật được Quẩy cùng MV.', 'error'); }
    finally { setBusy(false); }
  }

  async function startHypeParty() {
    if (!state || (!token && !isP3Mock) || !hype.enabled || hypePartySecondsRemaining > 0 || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const ack = await sendWithSingleStaleRevisionRetry(
        state.revision,
        (revision) => cinemaApi.startHypeParty(token, revision),
        () => cinemaApi.getState(),
        (fresh) => acceptCinemaState(fresh, Date.now()),
        (error) => error instanceof ApiError && error.code === 'STALE_REVISION',
      );
      if (!ack.ok) throw new Error(ack.message ?? 'Không thể bật cả rạp quẩy.');
      notify('Đã nhận lệnh cả rạp quẩy.');
      await refresh({ queueIfBusy: true });
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Không thể bật cả rạp quẩy.', 'error');
    } finally { setBusy(false); }
  }

  function updateHypeLed(patch: Partial<CinemaHypeLedSettings>) {
    if (!state || (!token && !isP3Mock)) return;
    const optimistic = { ...hypeLedDraftRef.current, ...patch };
    hypeLedDraftRef.current = optimistic;
    setHypeLedDraft(optimistic);
    hypeLedPendingRef.current += 1;
    const sendPatch = async () => {
      const current = cinemaStateRef.current;
      if (!current) throw new Error('Chưa tải được trạng thái Cinema.');
      const ack = await sendWithSingleStaleRevisionRetry(
        current.revision,
        (revision) => cinemaApi.setHypeLed(token, patch, revision),
        () => cinemaApi.getState(),
        (fresh) => acceptCinemaState(fresh, Date.now()),
        (error) => error instanceof ApiError && error.code === 'STALE_REVISION',
      );
      if (!ack.ok) throw new Error(ack.message ?? 'Không cập nhật được cài đặt đèn quẩy.');
      const latest = cinemaStateRef.current;
      if (latest && ack.revision >= latest.revision) {
        acceptCinemaState({
          ...latest,
          revision: ack.revision,
          cinema: { ...latest.cinema, hypeLed: { ...(latest.cinema.hypeLed ?? DEFAULT_CINEMA_HYPE_LED), ...patch } },
        }, Date.now());
      }
      await refresh({ queueIfBusy: true });
    };
    hypeLedQueueRef.current = hypeLedQueueRef.current.then(sendPatch).catch(async (error: unknown) => {
      try { await refresh({ queueIfBusy: true }); } catch { /* Keep the last confirmed server value for rollback. */ }
      notify(error instanceof Error ? error.message : 'Không cập nhật được cài đặt đèn quẩy.', 'error');
    }).finally(() => {
      hypeLedPendingRef.current = Math.max(0, hypeLedPendingRef.current - 1);
      if (hypeLedPendingRef.current === 0) {
        const latest = cinemaStateRef.current?.cinema.hypeLed ?? DEFAULT_CINEMA_HYPE_LED;
        hypeLedDraftRef.current = latest;
        setHypeLedDraft(null);
      }
    });
  }

  function commitLedBrightness() {
    if (ledBrightnessDraft === null) return;
    const next = ledBrightnessDraft;
    setLedBrightnessDraft(null);
    updateHypeLed({ brightnessPercent: next });
  }

  function tapLedBeat() {
    const anchor = serverClockAnchorRef.current;
    const now = Math.round(anchor.serverTimeMs + Math.max(0, performance.now() - anchor.monotonicMs));
    let taps = hypeLedTapTimesRef.current;
    if (taps.length > 0 && now - taps[taps.length - 1]! > 2_000) taps = [];
    taps = [...taps, now].slice(-9);
    hypeLedTapTimesRef.current = taps;
    if (taps.length < 4) {
      setLedTapMessage(`Gõ thêm ${4 - taps.length} lần`);
      return;
    }
    const periodMs = cinemaLedTapPeriodMs(taps);
    if (periodMs === null) return;
    setLedTapMessage(`Nhịp: ${Math.round(60_000 / periodMs)}/phút`);
    updateHypeLed({ speed: 'TAP', tap: { periodMs, anchorServerMs: now } });
  }

  async function updateFx(patch: Partial<CinemaFxSettings>, options: { quiet?: boolean } = {}): Promise<boolean> {
    if (!state || !token) return false;
    const quiet = options.quiet === true;
    if (!quiet) {
      setBusy(true);
      setMessage('');
    }
    const send = async (revision: number, retried: boolean): Promise<void> => {
      try {
        const ack = await cinemaApi.setFx(token, patch, revision);
        if (!ack.ok) {
          if (ack.code === 'STALE_REVISION' && !retried) {
            const fresh = await cinemaApi.getState();
            acceptCinemaState(fresh, Date.now());
            await send(fresh.revision, true);
            return;
          }
          throw new Error(ack.message ?? 'Không cập nhật được đèn và hiệu ứng Cinema.');
        }
      } catch (error) {
        if (error instanceof ApiError && error.code === 'STALE_REVISION' && !retried) {
          const fresh = await cinemaApi.getState();
          acceptCinemaState(fresh, Date.now());
          await send(fresh.revision, true);
          return;
        }
        throw error;
      }
    };
    try {
      await send(state.revision, false);
      if (!quiet) notify('Đã cập nhật cài đặt Cinema.');
      await refresh({ queueIfBusy: true });
      return true;
    } catch (error) { notify(error instanceof Error ? error.message : 'Không cập nhật được đèn và hiệu ứng Cinema.', 'error'); return false; }
    finally { if (!quiet) setBusy(false); }
  }

  async function setBackground(mediaId: string | null) {
    if (!state || (!token && !isP3Mock)) return;
    if (mediaId) {
      const candidate = media.find((item) => item.id === mediaId);
      if (candidate?.kind === 'LOCAL' && await checkLocalVideo(candidate, { priority: 'manual', force: true }) === 'unplayable') {
        notify(CINEMA_VIDEO_PLAYBACK_WARNING, 'error');
        return;
      }
    }
    const authToken = token ?? '';
    setBusy(true);
    setMessage('');
    const send = async (revision: number, retried: boolean): Promise<void> => {
      try {
        const ack = await cinemaApi.setBackground(authToken, mediaId, revision);
        if (!ack.ok) {
          if (ack.code === 'STALE_REVISION' && !retried) {
            const fresh = await cinemaApi.getState();
            acceptCinemaState(fresh, Date.now());
            await send(fresh.revision, true);
            return;
          }
          throw new Error(ack.message ?? 'Không cập nhật được video nền Cinema.');
        }
      } catch (error) {
        if (error instanceof ApiError && error.code === 'STALE_REVISION' && !retried) {
          const fresh = await cinemaApi.getState();
          acceptCinemaState(fresh, Date.now());
          await send(fresh.revision, true);
          return;
        }
        throw error;
      }
    };
    try {
      await send(state.revision, false);
      notify(mediaId ? 'Đã đặt video nền Cinema.' : 'Đã bỏ video nền Cinema.');
      await refresh({ queueIfBusy: true });
    } catch (error) { notify(error instanceof Error ? error.message : 'Không cập nhật được video nền Cinema.', 'error'); }
    finally { setBusy(false); }
  }

  async function setLoop(loop: boolean) {
    if (!state || (!token && !isP3Mock)) return;
    setBusy(true);
    setMessage('');
    try {
      const ack = await sendWithSingleStaleRevisionRetry(
        state.revision,
        (revision) => cinemaApi.setLoop(token ?? '', loop, revision),
        () => cinemaApi.getState(),
        (fresh) => acceptCinemaState(fresh, Date.now()),
        (error) => error instanceof ApiError && error.code === 'STALE_REVISION',
      );
      if (!ack.ok) throw new Error(ack.message ?? 'Không cập nhật được chế độ lặp video.');
      notify(loop ? 'Đã bật lặp video.' : 'Đã tắt lặp video.');
      await refresh({ queueIfBusy: true });
    } catch (error) { notify(error instanceof Error ? error.message : 'Không cập nhật được chế độ lặp video.', 'error'); }
    finally { setBusy(false); }
  }

  function adjustWaitingMusicVolume(delta: number) {
    if (!audioSettings) return;
    const next = Math.min(100, Math.max(0, audioSettings.waitingMusicVolumePercent + delta));
    if (next !== audioSettings.waitingMusicVolumePercent) void updateFx({ waitingMusicVolumePercent: next });
  }

  async function runAudioCommand(command: CinemaAudioCommand) {
    if (!state || !token) return;
    setBusy(true);
    setMessage('');
    const send = async (revision: number, retried: boolean): Promise<void> => {
      try {
        const ack = await cinemaApi.commandAudio(token, command, revision);
        if (ack.ok) return;
        if (ack.code === 'STALE_REVISION' && !retried) {
          const fresh = await cinemaApi.getState();
          acceptCinemaState(fresh, Date.now());
          await send(fresh.revision, true);
          return;
        }
        throw new Error(ack.message ?? 'Không điều khiển được nhạc nền.');
      } catch (error) {
        if (error instanceof ApiError && error.code === 'STALE_REVISION' && !retried) {
          const fresh = await cinemaApi.getState();
          acceptCinemaState(fresh, Date.now());
          await send(fresh.revision, true);
          return;
        }
        throw error;
      }
    };
    try {
      await send(state.revision, false);
      notify('Đã gửi lệnh nhạc nền đến màn phát.');
      await refresh({ queueIfBusy: true });
    } catch (error) { notify(error instanceof Error ? error.message : 'Không điều khiển được nhạc nền.', 'error'); }
    finally { setBusy(false); }
  }

  async function updateSeatPace(nextPace: CinemaSeatPaceSettings) {
    if (!state || !token) return;
    setBusy(true);
    setMessage('');
    try {
      const ack = await cinemaApi.setSeatPace(token, nextPace, state.revision);
      if (!ack.ok) throw new Error(ack.message ?? 'Không lưu được nhịp đổi ghế.');
      setSeatPaceDraft(nextPace);
      notify('Nhịp đổi ghế đã được áp dụng từ tick kế tiếp.');
      await refresh({ queueIfBusy: true });
    } catch (error) { notify(error instanceof Error ? error.message : 'Không lưu được nhịp đổi ghế.', 'error'); }
    finally { setBusy(false); }
  }

  function commitDim() {
    if (!fx || dimDraft === null || dimDraft === fx.dimPercent || lastSentDim.current === dimDraft) return;
    lastSentDim.current = dimDraft;
    void updateFx({ dimPercent: dimDraft });
  }

  function toggleHouseLights() {
    if (!fx) return;
    void updateFx(fx.lightsMode === 'AUTO'
      ? { lightsMode: 'MANUAL', manualLightsOn: !lightsOn }
      : { manualLightsOn: !lightsOn });
  }

  async function resetLikes() {
    if (!state || !token) return;
    setBusy(true);
    try {
      const ack = await cinemaApi.resetLikes(token, state.revision);
      if (!ack.ok) throw new Error(ack.message ?? 'Không đặt lại được buổi xem.');
      notify('Đã đặt lại bảng tim cho buổi xem hiện tại.');
      await refresh({ queueIfBusy: true });
    } catch (error) { notify(error instanceof Error ? error.message : 'Không đặt lại được buổi xem.', 'error'); }
    finally { setBusy(false); }
  }

  function saveTikTokUsername(value: string) {
    setTikTokUsername(value);
    try {
      if (value.trim()) localStorage.setItem('quiz.tiktokUsername', value.trim());
      else localStorage.removeItem('quiz.tiktokUsername');
    } catch { /* Keep the username in component state for this visit. */ }
  }

  async function connectTikTok(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const username = tiktokUsername.trim();
    if (!token && !isP3Mock) { notify('Bước kết nối TikTok thất bại: cần mã quản trị.', 'error'); return; }
    if (!isValidTikTokUsername(username)) { notify('Bước kiểm tra username thất bại: nhập username hoặc URL TikTok LIVE hợp lệ.', 'error'); return; }
    setBusy(true);
    setMessage('');
    try {
      const result = await cinemaApi.connectLive(token, username);
      setTikTokStatus(result.status);
      setActiveTikTokUsername(username);
      notify(`Đã kết nối ${displayTikTokUsername(username)} từ Cinema; video đang chọn được giữ nguyên.`);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'LIVE_SOURCE_IN_USE') {
        setTikTokStatus('IN_USE');
        try {
          const sessionId = await client.currentSession();
          setPendingTikTokSwitch({ username, sessionId });
        } catch (sessionError) {
          notify(`Bước kiểm tra phiên đang chạy thất bại: ${cinemaConnectionErrorMessage(sessionError)}`, 'error');
        }
      } else {
        notify(`Bước kết nối TikTok ${displayTikTokUsername(username)} thất bại: ${cinemaConnectionErrorMessage(error)}`, 'error');
      }
    } finally { setBusy(false); }
  }

  async function continueTikTokSwitch() {
    const pending = pendingTikTokSwitch;
    if (!pending) return;
    setPendingTikTokSwitch(null);
    setBusy(true);
    setMessage('');
    let stage = 'kiểm tra lại phiên đang chạy';
    try {
      const currentSessionId = await client.currentSession();
      if (currentSessionId !== pending.sessionId)
        throw new Error('Phiên đã thay đổi trong lúc xác nhận. Hãy kiểm tra trạng thái rồi thử lại.');
      if (currentSessionId) {
        stage = 'dừng phiên Quiz đang chạy';
      const activeSnapshot = snapshot && currentSessionId === snapshot.public.sessionId
          ? snapshot
          : await client.getState(token, currentSessionId);
        if (activeSnapshot.sessionStatus === 'OPEN') {
          const response = await client.sendCommand(token, currentSessionId, buildCommandEnvelope(
            activeSnapshot,
            { type: 'STOP', reason: 'Chuyển nguồn LIVE từ Cinema' },
            'cinema-tiktok',
          ));
          if (!response.result.ok) throw new Error(response.result.message ?? 'Máy chủ không dừng phiên Quiz.');
          if (await client.currentSession() === currentSessionId)
            throw new Error('Phiên Quiz vẫn đang mở sau khi gửi lệnh dừng.');
        }
      }
      stage = 'ngắt nguồn TikTok hiện tại';
      const disconnected = await cinemaApi.disconnectLive(token);
      if (!disconnected.ok) throw new Error('Máy chủ chưa xác nhận đã ngắt nguồn.');
      setTikTokStatus(disconnected.status);
      setActiveTikTokUsername(null);
      stage = `kết nối TikTok ${displayTikTokUsername(pending.username)}`;
      const connected = await cinemaApi.connectLive(token, pending.username);
      setTikTokStatus(connected.status);
      setActiveTikTokUsername(pending.username);
      notify(`Đã chuyển nguồn sang ${displayTikTokUsername(pending.username)} từ Cinema; video đang chọn được giữ nguyên.`);
    } catch (error) {
      notify(`Bước ${stage} thất bại: ${cinemaConnectionErrorMessage(error)}`, 'error');
    } finally { setBusy(false); }
  }

  async function disconnectTikTok() {
    if (!token && !isP3Mock) { notify('Bước ngắt TikTok thất bại: cần mã quản trị.', 'error'); return; }
    setBusy(true);
    setMessage('');
    try {
      const result = await cinemaApi.disconnectLive(token);
      if (!result.ok) throw new Error('Máy chủ chưa xác nhận đã ngắt nguồn.');
      setTikTokStatus(result.status);
      setActiveTikTokUsername(null);
      notify('Đã ngắt nguồn TikTok từ Cinema. Video đang chọn được giữ nguyên.');
    } catch (error) {
      notify(`Bước ngắt TikTok thất bại: ${cinemaConnectionErrorMessage(error)}`, 'error');
    } finally { setBusy(false); }
  }

  function requestTikTokDisconnect() {
    if (tiktokStatus === 'CONNECTED' || tiktokStatus === 'RECONNECTING') {
      const username = activeTikTokUsername ? ` ${displayTikTokUsername(activeTikTokUsername)}` : '';
      requestConfirm(`Ngắt nguồn TikTok${username}? Phiên đang live có thể mất nguồn bình luận. Video đang chọn vẫn được giữ.`, () => void disconnectTikTok());
      return;
    }
    void disconnectTikTok();
  }

  const seekDurationMs = Math.max(0, mediaState?.durationMs ?? durationLabelMs ?? 0);
  const displayedSeekValue = Math.min(seekDurationMs, Math.max(0, seekValue));
  const mainVideoVolumePercent = mainVideoVolumeDraft ?? audioSettings?.mainVideoVolumePercent ?? 100;
  const mainVideoVolumeServerValueRef = useRef(audioSettings?.mainVideoVolumePercent ?? 100);
  mainVideoVolumeServerValueRef.current = audioSettings?.mainVideoVolumePercent ?? 100;
  const mainVideoVolumeDisabled = !canControl || !selected || selected.kind === 'DRIVE';
  function startSeekDrag() {
    seekDraggingRef.current = true;
  }
  function finishSeekDrag() {
    if (!seekDraggingRef.current) return;
    seekDraggingRef.current = false;
    seekHoldUntilRef.current = performance.now() + 800;
  }
  function changeSeekValue(value: number) {
    setSeekValue(value);
    if (!seekDraggingRef.current) seekHoldUntilRef.current = performance.now() + 800;
  }
  function scheduleMainVideoVolumeUpdate(value: number) {
    if (!audioSettings || !selected || selected.kind === 'DRIVE') return;
    mainVideoVolumeDraftRef.current = value;
    if (mainVideoVolumeCommitTimerRef.current !== null) return;
    const flush = () => {
      mainVideoVolumeCommitTimerRef.current = null;
      const next = mainVideoVolumeDraftRef.current;
      if (next === null) return;
      if (mainVideoVolumeRequestInFlightRef.current) {
        mainVideoVolumeCommitTimerRef.current = window.setTimeout(flush, 50);
        return;
      }
      const waitMs = Math.max(0, 200 - (Date.now() - mainVideoVolumeLastSentAtRef.current));
      if (waitMs > 0) {
        mainVideoVolumeCommitTimerRef.current = window.setTimeout(flush, waitMs);
        return;
      }
      if (next === mainVideoVolumeServerValueRef.current) {
        mainVideoVolumeDraftRef.current = null;
        setMainVideoVolumeDraft(null);
        return;
      }
      mainVideoVolumeLastSentAtRef.current = Date.now();
      mainVideoVolumeRequestInFlightRef.current = true;
      void updateFx({ mainVideoVolumePercent: next }, { quiet: true }).then(async (success) => {
        if (!success) {
          try { await refresh({ queueIfBusy: true }); } catch { /* Keep the last server snapshot as the rollback value. */ }
          mainVideoVolumeDraftRef.current = null;
          setMainVideoVolumeDraft(null);
          return;
        }
        if (mainVideoVolumeDraftRef.current === next) {
          mainVideoVolumeDraftRef.current = null;
          setMainVideoVolumeDraft(null);
        }
      }).finally(() => {
        mainVideoVolumeRequestInFlightRef.current = false;
        const pending = mainVideoVolumeDraftRef.current;
        if (pending !== null) scheduleMainVideoVolumeUpdate(pending);
      });
    };
    const waitMs = Math.max(0, 200 - (Date.now() - mainVideoVolumeLastSentAtRef.current));
    mainVideoVolumeCommitTimerRef.current = window.setTimeout(flush, waitMs);
  }
  function changeMainVideoVolume(value: number) {
    mainVideoVolumeDraftRef.current = value;
    setMainVideoVolumeDraft(value);
    scheduleMainVideoVolumeUpdate(value);
  }
  function finishMainVideoVolumeDrag() {
    mainVideoVolumeDraggingRef.current = false;
    if (mainVideoVolumeDraftRef.current !== null) scheduleMainVideoVolumeUpdate(mainVideoVolumeDraftRef.current);
  }
  function seekToDraft() {
    const positionMs = displayedSeekValue;
    seekDraggingRef.current = false;
    seekHoldUntilRef.current = 0;
    setSeekValue(positionMs);
    runScheduledAction({ type: 'SEEK', positionMs });
  }

  return <main className="cinema-dashboard" data-testid="cinema-dashboard">
    <section className="cinema-page-heading">
      <div><span className="eyebrow">CINEMA · FFA AWARDS</span><h1>Điều khiển màn chiếu</h1><p>Video phát trên Overlay chương trình. Preview Dashboard luôn tắt tiếng.</p></div>
      <span className={'cinema-state-pill cinema-state-' + (pageStatus === 'ĐANG TẢI' ? 'loading' : selected ? mediaState?.state.toLowerCase() : 'empty')}>{pageStatus}</span>
    </section>
    <div className="cinema-notice-stack" data-testid="cinema-notice-stack">
      {message && <div className={'cinema-toast cinema-toast-' + messageKind} role={messageKind === 'error' ? 'alert' : 'status'}>
        <span>{message}</span><button type="button" aria-label="Đóng thông báo" onClick={() => setMessage('')}>×</button>
      </div>}
      {readWarning && <div className="cinema-toast cinema-toast-info" data-testid="cinema-read-warning" role="status">Máy chủ chưa phản hồi, đang thử lại</div>}
      {state?.appMode !== 'CINEMA' && <div className="cinema-toast cinema-toast-info" role="note">Đổi sang Cinema bằng nút trên cùng để phát và điều khiển video.</div>}
    </div>
    <div className={'cinema-dashboard-grid' + (ledPanelOpen ? ' is-led-panel-open' : '')} data-p3-mock={isP3Mock ? 'true' : undefined}>
      <section className="cinema-col-live" data-testid="cinema-col-live">
        <section className="cinema-card cinema-control-card" data-testid="cinema-playback-card">
          <div className="cinema-card-title">
            <div><span className="eyebrow">ĐIỀU KHIỂN PHÁT</span><h2>{selected?.label ?? 'Chưa chọn video'}</h2></div>
            <div className="cinema-hype-stack">
              <div className="cinema-hype-control" data-testid="cinema-hype-control">
                <div className="cinema-hype-copy"><b>Quẩy cùng MV</b><small data-testid="cinema-hype-help">Người xem gõ "quẩy" để nhún và giơ đèn · bật tới khi bạn tắt</small></div>
                <div className="cinema-hype-actions">
                  <button className="cinema-hype-toggle" type="button" role="switch" aria-label="Quẩy cùng MV"
                    aria-checked={hype.enabled} data-testid="cinema-hype-toggle" disabled={!canControl}
                    title="Người xem gõ quẩy để nhún và giơ đèn; bật tới khi bạn tắt."
                    onClick={() => void updateHype(!hype.enabled)}>{hype.enabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}</button>
                  <button className="cinema-hype-party-button" type="button" data-testid="cinema-hype-party"
                    disabled={!canControl || !hype.enabled || hypePartySecondsRemaining > 0}
                    title={!hype.enabled ? 'Bật Quẩy trước' : hypePartySecondsRemaining > 0
                      ? `Đang quẩy · ${hypePartySecondsRemaining}s` : 'Bật cả rạp quẩy trong 10 giây'}
                    onClick={() => void startHypeParty()}>
                    {hypePartySecondsRemaining > 0 ? `Đang quẩy · ${hypePartySecondsRemaining}s` : 'Cả rạp quẩy'}
                  </button>
                  <button className="cinema-hype-led-button" type="button" data-testid="cinema-hype-led-toggle"
                    aria-expanded={ledPanelOpen} aria-controls="cinema-hype-led-panel"
                    onClick={() => setLedPanelOpen((open) => !open)}>Đèn</button>
                </div>
                <span className="cinema-hype-energy" data-testid="cinema-hype-energy">Độ cháy <b>{hype.energy} %</b></span>
              </div>
            </div>
          </div>
          {ledPanelOpen && <section id="cinema-hype-led-panel" className="cinema-hype-led-panel" data-testid="cinema-hype-led-panel" aria-label="Đèn quẩy">
            <h3 className="cinema-hype-led-heading">Đèn quẩy</h3>
            <div className="cinema-hype-led-controls">
              <div className="cinema-hype-led-row">
                <label htmlFor="cinema-hype-led-color-mode">Màu</label>
                <select id="cinema-hype-led-color-mode" aria-label="Màu đèn quẩy" value={visibleHypeLed.colorMode} disabled={!canControl}
                  onChange={(event) => updateHypeLed({ colorMode: event.currentTarget.value as CinemaHypeLedSettings['colorMode'] })}>
                  <option value="AUTO">Tự đổi</option><option value="SINGLE">Một màu</option><option value="DUAL">Hai màu</option><option value="PER_PERSON">Mỗi người một màu</option>
                </select>
              </div>
              {(visibleHypeLed.colorMode === 'SINGLE' || visibleHypeLed.colorMode === 'DUAL') && <div className="cinema-hype-led-row cinema-hype-led-color-row">
                <span className="cinema-hype-led-label">{visibleHypeLed.colorMode === 'DUAL' ? 'Màu A' : 'Màu'}</span>
                <div className="cinema-hype-led-colors">
                  {CINEMA_LED_COLORS.map((color) => <button key={color} type="button" className="cinema-hype-led-swatch"
                    style={{ backgroundColor: color }} aria-label={`Chọn màu ${color}`} aria-pressed={visibleHypeLed.colorA === color}
                    disabled={!canControl} onClick={() => updateHypeLed({ colorA: color })} />)}
                  <input type="color" aria-label="Màu tự chọn A" value={visibleHypeLed.colorA} disabled={!canControl}
                    onChange={(event) => updateHypeLed({ colorA: event.currentTarget.value })} />
                </div>
                {visibleHypeLed.colorMode === 'DUAL' && <>
                  <span className="cinema-hype-led-label">Màu B</span>
                  <div className="cinema-hype-led-colors">
                    {CINEMA_LED_COLORS.map((color) => <button key={color} type="button" className="cinema-hype-led-swatch"
                      style={{ backgroundColor: color }} aria-label={`Chọn màu B ${color}`} aria-pressed={visibleHypeLed.colorB === color}
                      disabled={!canControl} onClick={() => updateHypeLed({ colorB: color })} />)}
                    <input type="color" aria-label="Màu tự chọn B" value={visibleHypeLed.colorB} disabled={!canControl}
                      onChange={(event) => updateHypeLed({ colorB: event.currentTarget.value })} />
                  </div>
                </>}
              </div>}
              <div className="cinema-hype-led-row">
                <label htmlFor="cinema-hype-led-pattern">Kiểu sáng</label>
                <select id="cinema-hype-led-pattern" aria-label="Kiểu sáng đèn quẩy" value={visibleHypeLed.pattern} disabled={!canControl}
                  onChange={(event) => updateHypeLed({ pattern: event.currentTarget.value as CinemaHypeLedSettings['pattern'] })}>
                  <option value="AUTO">Tự đổi</option><option value="STEADY">Sáng đều</option><option value="BLINK">Nháy</option><option value="ALT">Xen kẽ</option><option value="WAVE">Sóng</option><option value="TWINKLE">Lấp lánh</option>
                </select>
              </div>
              <div className={'cinema-hype-led-row cinema-hype-led-speed-row' + (visibleHypeLed.pattern === 'STEADY' ? ' is-disabled' : '')}>
                <span className="cinema-hype-led-label">Tốc độ</span>
                <div className="cinema-hype-led-speeds">
                  {([['SLOW', 'Chậm'], ['NORMAL', 'Vừa'], ['FAST', 'Nhanh']] as const).map(([speed, label]) => <button key={speed} type="button"
                    aria-pressed={visibleHypeLed.speed === speed} disabled={!canControl || visibleHypeLed.pattern === 'STEADY'}
                    onClick={() => updateHypeLed({ speed, tap: null })}>{label}</button>)}
                  <button type="button" data-testid="cinema-hype-led-tap" aria-pressed={visibleHypeLed.speed === 'TAP'}
                    disabled={!canControl || visibleHypeLed.pattern === 'STEADY'} onClick={tapLedBeat}>Gõ nhịp</button>
                  <button type="button" data-testid="cinema-hype-led-music" aria-pressed={visibleHypeLed.speed === 'MUSIC'}
                    disabled={!canControl} onClick={() => updateHypeLed({ speed: 'MUSIC', tap: null })}>Theo nhạc MV</button>
                  {ledTapMessage && <output className="cinema-hype-led-tap-message" aria-live="polite">{ledTapMessage}</output>}
                </div>
                {ledBeatStatusText && <output className="cinema-hype-led-beat-status" data-testid="cinema-hype-led-beat-status" aria-live="polite">{ledBeatStatusText}</output>}
              </div>
              <div className="cinema-hype-led-row">
                <label htmlFor="cinema-hype-led-brightness">Độ sáng</label>
                <div className="cinema-hype-led-brightness">
                  <input id="cinema-hype-led-brightness" data-testid="cinema-hype-led-brightness" type="range" min="40" max="100" step="1"
                    value={ledBrightnessDraft ?? hypeLed.brightnessPercent} disabled={!canControl}
                    onChange={(event) => setLedBrightnessDraft(Number(event.currentTarget.value))}
                    onPointerUp={commitLedBrightness} onPointerCancel={commitLedBrightness} onKeyUp={commitLedBrightness} onBlur={commitLedBrightness} />
                  <output>{ledBrightnessDraft ?? hypeLed.brightnessPercent}%</output>
                </div>
              </div>
            </div>
            <aside className="cinema-hype-led-preview-block">
              <span>6 que xem thử</span>
              <div className="cinema-hype-led-preview" data-testid="cinema-hype-led-preview" data-frame-mode={ledFrame(ledPreviewClockMs, ledPreviewSettings).mode}>
                {Array.from({ length: 6 }, (_, index) => {
                  const stick = ledStickFrame(ledPreviewClockMs, ledPreviewSettings, `cinema-preview-${index + 1}`, index);
                  return <i key={index} aria-hidden="true" style={{ backgroundColor: stick.color, opacity: stick.brightnessPercent / 100 }} />;
                })}
              </div>
              <button className="cinema-hype-led-reset" type="button" disabled={!canControl}
                onClick={() => { hypeLedTapTimesRef.current = []; setLedTapMessage(''); setLedBrightnessDraft(null); updateHypeLed(DEFAULT_CINEMA_HYPE_LED); }}>Về mặc định</button>
            </aside>
          </section>}
          <MutedPreview state={state} media={selected} probeStatus={selected ? videoProbeStatuses[selected.id] : undefined} />
          {selected?.warning && <p className="cinema-warning cinema-warning-panel">{selected.warning}</p>}
          {mediaState?.error && <p className="cinema-warning cinema-warning-panel" role="alert">{mediaState.error}. Overlay sẽ giữ nền chờ.</p>}
          <div className="cinema-controls">
            <button className="primary-button" type="button" disabled={!canControl || !selected || (mediaState?.state === 'PLAYING' && scheduledAt === null)} onClick={playNow}>Phát ngay</button>
            <label className={'cinema-loop-toggle' + (state?.cinema.loop ? ' is-on' : '')}>
              <input type="checkbox" role="switch" aria-label="Lặp video" checked={state?.cinema.loop ?? false} disabled={!canControl}
                onChange={(event) => void setLoop(event.currentTarget.checked)} />
              <span>Lặp video</span><strong>{state?.cinema.loop ? 'BẬT' : 'TẮT'}</strong>
            </label>
            {scheduledAt !== null && <button type="button" disabled={!canControl} onClick={cancelSchedule}>Huỷ lịch</button>}
            <button type="button" disabled={!canControl || mediaState?.state !== 'PLAYING'} onClick={() => runCommand({ type: 'PAUSE' })}>Tạm dừng</button>
            <button type="button" disabled={!canControl} onClick={() => runScheduledAction({ type: 'NEXT' })}>Video kế tiếp</button>
          </div>
          <div className="cinema-seek-row">
            <input aria-label="Vị trí video" data-testid="cinema-seek-slider" type="range" min="0" max={seekDurationMs} step="1000" value={displayedSeekValue} disabled={!canControl || !selected || seekDurationMs <= 0} onPointerDown={startSeekDrag} onPointerUp={finishSeekDrag} onPointerCancel={finishSeekDrag} onKeyDown={startSeekDrag} onKeyUp={finishSeekDrag} onBlur={finishSeekDrag} onChange={(event) => changeSeekValue(Number(event.currentTarget.value))} />
            <span data-testid="cinema-playback-clock">{formatCinemaPlaybackTime(playbackPositionMs)} / {formatCinemaPlaybackTime(durationLabelMs)}</span>
            <span className="cinema-seek-draft" data-testid="cinema-seek-time" aria-live="polite">{seekDraftActive ? `Tua tới ${formatCinemaPlaybackTime(displayedSeekValue)}` : ''}</span>
            <button type="button" disabled={!canControl || !selected || seekDurationMs <= 0} onClick={seekToDraft}>Tua</button>
            <div className="cinema-main-video-volume" data-testid="cinema-main-video-volume"
              title={selected?.kind === 'DRIVE' ? 'Video Drive không chỉnh được âm lượng.' : undefined}>
              <label htmlFor="cinema-main-video-volume-slider">Âm lượng video</label>
              <input id="cinema-main-video-volume-slider" aria-label="Âm lượng video" data-testid="cinema-main-video-volume-slider" type="range" min="0" max="100" step="1"
                value={mainVideoVolumePercent} disabled={mainVideoVolumeDisabled}
                onPointerDown={() => { mainVideoVolumeDraggingRef.current = true; }}
                onPointerUp={finishMainVideoVolumeDrag} onPointerCancel={finishMainVideoVolumeDrag}
                onKeyDown={() => { mainVideoVolumeDraggingRef.current = true; }} onKeyUp={finishMainVideoVolumeDrag} onBlur={finishMainVideoVolumeDrag}
                onChange={(event) => changeMainVideoVolume(Number(event.currentTarget.value))} />
              <output data-testid="cinema-main-video-volume-value" htmlFor="cinema-main-video-volume-slider">{mainVideoVolumePercent}%</output>
              {selected?.kind === 'DRIVE' && <span className="sr-only">Video Drive không chỉnh được âm lượng.</span>}
            </div>
          </div>
        </section>
        <LoadBoard view={loadView} variant="cinema" />
      </section>

      <CinemaPollPanel token={token} poll={pollState} mediaPlaying={mediaState?.state === 'PLAYING'} serverTimeMs={state?.serverTimeMs ?? Date.now()} loadView={loadView} canControl={canControl} onRefresh={refresh} onRequestConfirm={requestConfirm} />

      <section className="cinema-tab-column" data-testid="cinema-tab-column">
        <div className="cinema-tab-list" role="tablist" aria-label="Nhóm điều khiển Cinema" data-testid="cinema-tablist">
          {CINEMA_TABS.map((tab, index) => <button key={tab.id} ref={(element) => { tabButtonRefs.current[index] = element; }} type="button" role="tab"
            id={'cinema-tab-' + tab.id} aria-controls={'cinema-panel-' + tab.id} aria-selected={activeTab === tab.id} tabIndex={activeTab === tab.id ? 0 : -1}
            onClick={() => setActiveTab(tab.id)} onKeyDown={(event) => handleTabKeyDown(event, index)}>
            {tab.label}{tab.id === 'video' && activeJobCount > 0 && <span className="cinema-tab-badge" aria-label={activeJobCount + ' lượt tải đang chạy'}>{activeJobCount}</span>}
          </button>)}
        </div>
        <div className="cinema-tab-panel-wrap">
          <section className="cinema-tab-panel" role="tabpanel" tabIndex={0} id="cinema-panel-mc" aria-labelledby="cinema-tab-mc" data-testid="cinema-tabpanel" hidden={activeTab !== 'mc'}>
            <p className={'cinema-mc-voice-status is-' + mcVoicePresentation.tone} data-testid="cinema-mc-voice-status" role="status" aria-live="polite">{mcVoicePresentation.text}</p>
            {snapshot
              ? <CinemaMcPanel client={client} token={token} snapshot={snapshot} director={mcDirector} canControl={canControl} onRefresh={refresh} initialText={initialMcText} />
              : <div className="cinema-card cinema-hint">Tạo phiên Quiz để dùng điều khiển MC.</div>}
          </section>

          <section className="cinema-tab-panel" role="tabpanel" tabIndex={0} id="cinema-panel-video" aria-labelledby="cinema-tab-video" data-testid="cinema-video-panel" hidden={activeTab !== 'video'}>
            <CinemaLibraryPanel token={token} media={media} remoteJobs={mediaJobs} selectedMediaId={selected?.id ?? null}
              playingMediaId={mediaState?.state === 'PLAYING' ? mediaState.mediaId : null} backgroundMediaId={backgroundMediaId}
              canControl={canControl} isLive={Boolean(liveMediaOrPoll)} videoProbeStatuses={videoProbeStatuses} onSetBackground={(mediaId) => void setBackground(mediaId)}
              onSelect={(command) => {
                if (command.type === 'SELECT') {
                  const selectedMedia = media.find((item) => item.id === command.mediaId);
                  if (selectedMedia?.kind === 'LOCAL') void checkLocalVideo(selectedMedia, { priority: 'manual' });
                }
                void runCommand(command);
              }} onRefresh={refresh} onToast={notify} onRequestConfirm={requestConfirm} onActiveJobCount={setActiveJobCount} />
            <section className="cinema-card cinema-schedule-card" data-testid="cinema-schedule-card">
              <div className="cinema-card-title"><div><span className="eyebrow">ĐIỀU KHIỂN VIDEO</span><h2>Hẹn giờ phát</h2></div>
                {scheduledAt !== null && <span className="cinema-p3-pill warn">LỊCH {scheduledTimeLabel(scheduledAt)}</span>}
              </div>
              <div className="cinema-schedule">
                <label>Hẹn giờ phát<input aria-label="Hẹn giờ phát" type="datetime-local" value={scheduleValue} onChange={(event) => setScheduleValue(event.currentTarget.value)} /></label>
                <button type="button" disabled={!canControl || !selected} onClick={() => { const startsAtServerMs = new Date(scheduleValue).getTime(); if (!Number.isFinite(startsAtServerMs)) { setMessage('Chọn thời điểm phát hợp lệ.'); return; } void runCommand({ type: 'PLAY', startsAtServerMs }); }}>Đặt lịch</button>
                {scheduledAt !== null && <button type="button" disabled={!canControl} onClick={cancelSchedule}>Huỷ lịch</button>}
                <small>Overlay mở muộn sẽ tự tua theo giờ máy chủ.</small>
              </div>
            </section>
          </section>

          <section className="cinema-tab-panel" role="tabpanel" tabIndex={0} id="cinema-panel-atmosphere" aria-labelledby="cinema-tab-atmosphere" data-testid="cinema-atmosphere-panel" hidden={activeTab !== 'atmosphere'}>
            {fx && <section className="cinema-fx-panel" data-testid="cinema-fx-panel" aria-labelledby="cinema-fx-title">
              <div className="cinema-fx-title"><div><span className="eyebrow">ĐÈN PHÒNG</span><h3 id="cinema-fx-title">Đèn phòng &amp; hiệu ứng</h3></div>
                <p className="cinema-fx-status" data-testid="cinema-fx-status"><b>{fx.lightsMode === 'AUTO' ? 'TỰ ĐỘNG' : 'THỦ CÔNG'}</b><span>Đèn: {lightsOn ? 'đang sáng' : 'đang tắt'}{fx.lightsMode === 'AUTO' ? ' (tự động: ' + autoLightsReason + ')' : ''}</span></p>
              </div>
              <div className="cinema-fx-button-row">
                <div className="cinema-fx-mode" role="group" aria-label="Chế độ đèn phòng">
                  <button type="button" aria-pressed={fx.lightsMode === 'AUTO'} disabled={!canControl} onClick={() => void updateFx({ lightsMode: 'AUTO' })}>Tự động</button>
                  <button type="button" aria-pressed={fx.lightsMode === 'MANUAL'} disabled={!canControl} onClick={() => void updateFx({ lightsMode: 'MANUAL' })}>Thủ công</button>
                </div>
                <button type="button" className="cinema-fx-light-toggle" disabled={!canControl} onClick={toggleHouseLights}>{lightsOn ? 'Tắt đèn' : 'Bật đèn'}</button>
                {fx.lightsMode === 'MANUAL' && <button type="button" disabled={!canControl} onClick={() => void updateFx({ lightsMode: 'AUTO' })}>Trả về Tự động</button>}
              </div>
              <div className="cinema-fx-fields">
                <label className="cinema-fx-range">Độ tối <span>{dimDraft ?? fx.dimPercent}%</span>
                  <input aria-label="Độ tối" type="range" min="0" max="60" step="5" value={dimDraft ?? fx.dimPercent} disabled={!canControl}
                    onChange={(event) => setDimDraft(Number(event.currentTarget.value))} onPointerUp={commitDim} onKeyUp={commitDim} onBlur={commitDim} />
                </label>
                <label>Tốc độ chuyển
                  <select aria-label="Tốc độ chuyển" value={fx.transition} disabled={!canControl} onChange={(event) => void updateFx({ transition: event.currentTarget.value as CinemaFxSettings['transition'] })}>
                    <option value="FAST">Nhanh · 1 s</option><option value="NORMAL">Vừa · 2,5 s</option><option value="SLOW">Chậm · 4 s</option>
                  </select>
                </label>
              </div>
              <div className="cinema-fx-toggles">
                <label><input type="checkbox" checked={fx.sparkleEnabled} disabled={!canControl} onChange={(event) => void updateFx({ sparkleEnabled: event.currentTarget.checked })} />Lấp lánh nhẹ</label>
                <label><input type="checkbox" checked={fx.videoSpillEnabled} disabled={!canControl} onChange={(event) => void updateFx({ videoSpillEnabled: event.currentTarget.checked })} />Ánh video hắt xuống ghế</label>
              </div>
              <small className="cinema-fx-note">Mặc định tắt. Bật sau khi đã xem thử trên TikTok.</small>
            </section>}
            {audioSettings && <section className="cinema-audio-panel" data-testid="cinema-audio-panel" aria-labelledby="cinema-audio-title">
              <div className="cinema-audio-heading"><div><span className="eyebrow">ÂM THANH CHỜ</span><h3 id="cinema-audio-title">Nhạc nền</h3></div>
                <label className="cinema-audio-toggle"><input aria-label="Bật nhạc nền" type="checkbox" checked={audioSettings.waitingMusicEnabled} disabled={!canControl} onChange={(event) => void updateFx({ waitingMusicEnabled: event.currentTarget.checked })} />Bật</label>
              </div>
              <div className="cinema-audio-now-playing" aria-live="polite">
                <b data-testid="cinema-audio-track-title">{playingTrack?.name ?? 'Chưa phát'}</b>
                <span data-testid="cinema-audio-track-time">{formatAudioTime(audioElapsedMs)} / {formatAudioTime(audioPlayback?.durationMs)}</span>
                <small data-testid="cinema-audio-availability">{programIsOpen ? 'Màn phát đang kết nối' : 'Chưa có màn phát'}</small>
              </div>
              <div className="cinema-audio-settings">
                <div className="cinema-audio-volume">
                  <span>Âm lượng</span>
                  <div className="cinema-audio-volume-controls" role="group" aria-label="Điều chỉnh âm lượng nhạc nền">
                    <button type="button" aria-label="Giảm âm lượng nhạc nền" disabled={!canControl || audioSettings.waitingMusicVolumePercent === 0} onClick={() => adjustWaitingMusicVolume(-5)}>−</button>
                    <output aria-label="Mức âm lượng nhạc nền" data-testid="cinema-audio-volume">{audioSettings.waitingMusicVolumePercent}%</output>
                    <button type="button" aria-label="Tăng âm lượng nhạc nền" disabled={!canControl || audioSettings.waitingMusicVolumePercent === 100} onClick={() => adjustWaitingMusicVolume(5)}>+</button>
                  </div>
                </div>
                <label>Chế độ phát
                  <select aria-label="Chế độ nhạc nền" value={audioSettings.waitingMusicMode} disabled={!canControl} onChange={(event) => void updateFx({ waitingMusicMode: event.currentTarget.value as CinemaFxSettings['waitingMusicMode'] })}>
                    <option value="ROTATE">Luân phiên</option><option value="REPEAT_ONE">Lặp một bài</option>
                  </select>
                </label>
              </div>
              <label className="cinema-audio-track-select">Bài nhạc
                <select aria-label="Chọn bài nhạc nền" value={audioPlayback?.trackId ?? CINEMA_WAITING_MUSIC_TRACKS[0].id} disabled={!canControl} onChange={(event) => void runAudioCommand({ type: 'SELECT', trackId: event.currentTarget.value as CinemaWaitingMusicTrackId })}>
                  {CINEMA_WAITING_MUSIC_TRACKS.map((track) => <option key={track.id} value={track.id}>{track.name}</option>)}
                </select>
              </label>
              <div className="cinema-audio-controls">
                <button type="button" aria-label="Bài trước" disabled={!canControl} onClick={() => void runAudioCommand({ type: 'PREVIOUS' })}>Bài trước</button>
                <button type="button" className="primary-button" aria-label={audioPlayback?.state === 'PAUSED' ? 'Tiếp tục nhạc' : 'Tạm dừng nhạc'} disabled={!canControl} onClick={() => void runAudioCommand({ type: audioPlayback?.state === 'PAUSED' ? 'RESUME' : 'PAUSE' })}>{audioPlayback?.state === 'PAUSED' ? 'Tiếp tục' : 'Tạm dừng'}</button>
                <button type="button" aria-label="Bài kế tiếp" disabled={!canControl} onClick={() => void runAudioCommand({ type: 'NEXT' })}>Bài kế tiếp</button>
              </div>
              <small className="cinema-audio-note">Nhạc chỉ phát lúc chờ. Khi đang chiếu, tạm dừng hoặc bình chọn, nhạc sẽ tắt.</small>
            </section>}
          </section>

          <section className="cinema-tab-panel" role="tabpanel" tabIndex={0} id="cinema-panel-audience" aria-labelledby="cinema-tab-audience" data-testid="cinema-audience-panel" hidden={activeTab !== 'audience'}>
            <section className="cinema-card cinema-audience-control" data-testid="cinema-crowd-variant-control">
              <div className="cinema-card-title"><div><span className="eyebrow">BỐ TRÍ KHÁN GIẢ</span><h2>Phương án khán giả</h2></div></div>
              <div className="cinema-crowd-seg" role="group" aria-label="Phương án khán giả">
                {(['A', 'B', 'C'] as const).map((variant) => <button key={variant} type="button" aria-pressed={(state?.cinema.audience.variant ?? 'A') === variant} disabled={!canControl} onClick={() => void updateCrowdVariant(variant)}>{variant}</button>)}
              </div>
              <p>{state?.cinema.audience.variant === 'B' ? 'Phương án B · có thể chọn qua cấu hình overlay khi kiểm thử.' : state?.cinema.audience.variant === 'C' ? 'Phương án C · có thể chọn qua cấu hình overlay khi kiểm thử.' : 'Phương án A · mặc định vận hành.'}</p>
              <small>Ba phương án dùng cùng bố cục 50 ghế đã duyệt; có thể chuyển theo cấu hình buổi phát.</small>
            </section>
            <section className="cinema-card cinema-seat-pace" data-testid="cinema-seat-pace" aria-labelledby="cinema-seat-pace-title">
              <div className="cinema-seat-pace-heading"><div><span className="eyebrow">VẬN HÀNH</span><h3 id="cinema-seat-pace-title">Nhịp đổi ghế</h3></div>
                <div><button type="button" disabled={!canControl || !seatPaceDraft} onClick={() => seatPaceDraft && void updateSeatPace(seatPaceDraft)}>Lưu</button>
                  <button type="button" disabled={!canControl} onClick={() => void updateSeatPace({ vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 5, audienceChangeWindowMs: 10_000 })}>Mặc định</button></div>
              </div>
              <div className="cinema-seat-pace-fields">
                <label>VIP · ghế mỗi cửa sổ<input aria-label="Số ghế VIP tối đa" type="number" min="1" max="10" step="1" value={seatPaceDraft?.vipMaxSwaps ?? 3} disabled={!canControl} onChange={(event) => setSeatPaceDraft((current) => ({ ...(current ?? { vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 5, audienceChangeWindowMs: 10_000 }), vipMaxSwaps: Number(event.currentTarget.value) }))} /></label>
                <label>VIP · cửa sổ (ms)<input aria-label="Cửa sổ đổi VIP" type="number" min="5000" max="60000" step="1000" value={seatPaceDraft?.vipSwapWindowMs ?? 20_000} disabled={!canControl} onChange={(event) => setSeatPaceDraft((current) => ({ ...(current ?? { vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 5, audienceChangeWindowMs: 10_000 }), vipSwapWindowMs: Number(event.currentTarget.value) }))} /></label>
                <label>Khán giả · ghế mỗi cửa sổ<input aria-label="Số ghế khán giả tối đa" type="number" min="1" max="10" step="1" value={seatPaceDraft?.audienceMaxChanges ?? 5} disabled={!canControl} onChange={(event) => setSeatPaceDraft((current) => ({ ...(current ?? { vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 5, audienceChangeWindowMs: 10_000 }), audienceMaxChanges: Number(event.currentTarget.value) }))} /></label>
                <label>Khán giả · cửa sổ (ms)<input aria-label="Cửa sổ đổi khán giả" type="number" min="5000" max="60000" step="1000" value={seatPaceDraft?.audienceChangeWindowMs ?? 10_000} disabled={!canControl} onChange={(event) => setSeatPaceDraft((current) => ({ ...(current ?? { vipMaxSwaps: 3, vipSwapWindowMs: 20_000, audienceMaxChanges: 5, audienceChangeWindowMs: 10_000 }), audienceChangeWindowMs: Number(event.currentTarget.value) }))} /></label>
              </div>
            </section>
            <section className="cinema-card cinema-like-leaderboard" data-testid="cinema-like-leaderboard" aria-label="Top 20 thả tim">
              <div className="cinema-card-title"><div><span className="eyebrow">BUỔI XEM HIỆN TẠI</span><h3>Top 20 thả tim</h3></div><button type="button" className="cinema-p3-btn ghost" disabled={!canControl} onClick={() => requestConfirm('Đặt lại buổi xem sẽ xoá tim và ghế, giữ nguyên nhịp đổi ghế.', () => void resetLikes())}>Đặt lại buổi xem</button></div>
              <p className="cinema-hint">Số tim gần đúng vì TikTok gộp và lấy mẫu sự kiện khi phòng đông.</p>
              <ol>{likeLeaders.map((leader) => <li key={`${leader.rank}-${leader.safeDisplayName}`}><b>{leader.safeDisplayName}</b><span className="cinema-like-score">Điểm {leader.score.toFixed(1)}</span><span>♥ {leader.countedLikes.toLocaleString('vi-VN')}</span><small>{leader.seatLabel}</small></li>)}</ol>
              {!likeLeaders.length && <p className="cinema-empty">Chưa nhận được lượt tim trong buổi xem này.</p>}
              <small>{likeCountsApproximate ? 'Làm mới theo nhịp 5 giây · điểm đang giữ trong RAM.' : ''}</small>
            </section>
          </section>

          <section className="cinema-tab-panel" role="tabpanel" tabIndex={0} id="cinema-panel-system" aria-labelledby="cinema-tab-system" data-testid="cinema-system-panel" hidden={activeTab !== 'system'}>
            {SHOW_CINEMA_TIKTOK_SOURCE_CONTROL && <section className="cinema-card cinema-tiktok-connection" data-testid="cinema-tiktok-connection" aria-labelledby="cinema-tiktok-title">
              <div className="cinema-tiktok-heading">
                <span className="eyebrow">NGUỒN BÌNH LUẬN</span>
                <h2 id="cinema-tiktok-title">TikTok LIVE</h2>
                <p>Quản lý nguồn ngay tại Cinema. Video đang chọn không bị thay đổi.</p>
              </div>
              <form className="cinema-tiktok-form" onSubmit={(event) => void connectTikTok(event)}>
                <label htmlFor="cinema-tiktok-username">Username TikTok</label>
                <input id="cinema-tiktok-username" data-testid="cinema-tiktok-username" value={tiktokUsername}
                  onChange={(event) => saveTikTokUsername(event.currentTarget.value)} placeholder="@ten_tai_khoan" autoComplete="off" />
                <button className="primary-button" type="submit" disabled={busy || !tiktokUsername.trim()}>Kết nối</button>
                <button className="secondary-button" type="button" disabled={busy || tiktokStatus === 'DISCONNECTED'} onClick={requestTikTokDisconnect}>Ngắt</button>
              </form>
              <p className={'cinema-tiktok-status' + (tiktokStatus === 'CONNECTED' ? ' is-connected' : '')} data-testid="cinema-tiktok-status" role="status">
                <b>{tiktokStatus === 'CONNECTED' ? 'Đang kết nối' : tiktokStatus === 'CONNECTING' ? 'Đang kết nối…' : tiktokStatus === 'RECONNECTING' ? 'Đang kết nối lại…' : tiktokStatus === 'BLOCKED' ? 'Bị chặn' : tiktokStatus === 'IN_USE' ? 'Đang được phiên khác sử dụng' : 'Chưa kết nối'}</b>
                {activeTikTokUsername && <span>{displayTikTokUsername(activeTikTokUsername)}</span>}
              </p>
            </section>}
            <section className="cinema-card">
              <div className="cinema-card-title"><div><span className="eyebrow">KẾT NỐI</span><h2>Trạng thái hệ thống</h2></div></div>
              <dl className="cinema-system-status">
                <div><dt>WebSocket Dashboard</dt><dd data-testid="cinema-system-ws">{cinemaWsLabel}</dd></div>
                <div><dt>API server</dt><dd data-testid="cinema-system-api">{state ? 'Đang phản hồi' : 'Chưa có trạng thái'}</dd></div>
                <div><dt>Chế độ</dt><dd>{state?.appMode === 'CINEMA' ? 'Cinema' : state?.appMode === 'QUIZ' ? 'Quiz' : 'Chưa rõ'}</dd></div>
                <div><dt>Media</dt><dd>{mediaState?.state ?? 'Chưa có trạng thái'}</dd></div>
              </dl>
            </section>
            <section className="cinema-card" data-testid="cinema-system-downloads">
              <div className="cinema-card-title"><div><span className="eyebrow">TẢI LINK</span><h2>Lượt tải đang chạy · {activeLinkJobs.length}</h2></div></div>
              {liveMediaOrPoll && activeLinkJobs.length > 0 && <p className="cinema-system-warning" role="alert">Đang live trong khi tải link. File lớn có thể làm stream giật.</p>}
              {liveMediaOrPoll && selected && selected.kind !== 'LOCAL' && <p className="cinema-system-warning" role="alert" data-testid="cinema-remote-network-warning">Video {selected.kind === 'YOUTUBE' ? 'YouTube' : 'Google Drive'} đang phát trực tiếp và phụ thuộc mạng.</p>}
              {activeLinkJobs.length ? <ul className="cinema-system-job-list">{activeLinkJobs.map((job) => <li key={job.id}><b>{job.fileName}</b><span>{job.state === 'PROBING' ? 'Đang kiểm tra codec' : job.state === 'QUEUED' ? 'Đang chờ' : 'Đang tải'}</span></li>)}</ul>
                : <p className="cinema-empty">Không có lượt tải link nào đang chạy.</p>}
              <p className="cinema-hint">Tải link lớn trong lúc live có thể tranh băng thông, CPU và ổ đĩa với luồng phát.</p>
            </section>
            <section className="cinema-card cinema-restart-notes">
              <div className="cinema-card-title"><div><span className="eyebrow">SAU KHI KHỞI ĐỘNG LẠI</span><h2>Dữ liệu được giữ và dữ liệu sẽ mất</h2></div></div>
              <p><b>Được giữ:</b> chế độ, cài đặt đèn/hiệu ứng, nhịp đổi ghế, thư viện video và số tim.</p>
              <p><b>Sẽ mất:</b> lịch/phát video, lượt tải đang chạy, phương án khán giả đang dùng, nhạc đang phát và hàng chờ MC. Nháp MC, poll và link đang nhập chỉ nằm trong trình duyệt.</p>
              <p><b>Bình chọn:</b> câu hỏi đang mở có thể khôi phục nhưng mất dòng phụ và kiểu hiển thị; kết quả đã đóng không khôi phục vào snapshot Cinema.</p>
            </section>
          </section>
        </div>
      </section>
    </div>
    {confirmBody !== null && <CinemaConfirmDialog body={confirmBody} onCancel={cancelConfirm} onContinue={continueConfirm} />}
    {pendingTikTokSwitch && <CinemaConfirmDialog
      body={pendingTikTokSwitch.sessionId
        ? `Nguồn LIVE đang dùng cấu hình khác. Tiếp tục sẽ dừng phiên Quiz đang chạy, ngắt nguồn hiện tại rồi kết nối ${displayTikTokUsername(pendingTikTokSwitch.username)}. Video đang chọn trong Cinema vẫn được giữ.`
        : `Nguồn LIVE đang dùng cấu hình khác. Ngắt nguồn hiện tại rồi kết nối ${displayTikTokUsername(pendingTikTokSwitch.username)}? Video đang chọn trong Cinema vẫn được giữ.`}
      onCancel={() => setPendingTikTokSwitch(null)} onContinue={() => void continueTikTokSwitch()} />}
  </main>;
}
