import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  DANGEROUS_COMMANDS,
  type AdminSnapshot,
  type CommandBody,
  type CommandEnvelope,
  type CommandType,
  type CreateSessionRequest,
  type SimulatorRequest,
  type AppMode,
} from '@quiz/contracts';
import { ApiError, apiClient, type DashboardClient, type PreflightResponse, type SelfTestResponse, type SocketStatus, type SourceControlAction, type SystemChecksResponse } from './api/client';
import { mockClient } from './api/mockClient';
import { adminTokenForRuntime, overlayUrlForRuntime, shouldPersistAdminToken, type StormArenaInfo } from './desktopBridge';
import { SetupWizard } from './SetupWizard';
import { QuestionReviewPage } from './QuestionReviewPage';
import { NameModerationPage } from './NameModerationPage';
import { McChatPanel } from './McChatPanel';
import { StreamDelayCard } from './StreamDelayCard';
import type { StreamDelaySnapshot } from './api/client';
import { createApiNameModerationDataSource, createApiNameModerationPolicyDataSource } from './nameModerationData';
import { HudSettingsPage } from './HudSettingsPage';
import { ThemePage } from './ThemePage';
import { WinnersPage } from './WinnersPage';
import { CinemaPage } from './CinemaPage';
import { ModeSwitch } from './ModeSwitch';
import { cinemaApi } from './cinemaApi';
import { LoadBoard } from './load/LoadBoard';
import { useLoadBoard } from './load/useLoadBoard';
import { isSetupComplete, SETUP_DONE_KEY } from './setupWizardLogic';
import { approvedQuestionCount, buildSessionConfig, canCreateTikTokSession, displayTikTokUsername, isValidTikTokUsername, maxRoundScore } from './tiktokSessionLogic';
import {
  actionsFor,
  buildCommandEnvelope,
  canRetryStaleCommand,
  checkStatusTone,
  commandErrorMessage,
  commandForAction,
  connectionStatusLabel,
  connectionStatusTone,
  dangerousActions,
  formatTimeAgo,
  formatRetryWait,
  hasHighSourceLatencyWarning,
  hasSilentAcceptingWarning,
  overlayUrlFromLocation,
  overlayUrlForRole,
  type DashboardAction,
} from './logic';
import './style.css';

const TOKEN_KEY = 'quiz.adminToken';
const TIKTOK_USERNAME_KEY = 'quiz.tiktokUsername';
const isMock = new URLSearchParams(location.search).get('mock') === '1';
const p3Scene = isMock ? new URLSearchParams(location.search).get('p3') : null;
const client: DashboardClient = isMock ? mockClient : apiClient;
if (isMock) {
  const seatCapacity = Number(new URLSearchParams(location.search).get('mockSeatCapacity'));
  mockClient.setLobbySeatCapacity(Number.isInteger(seatCapacity) && seatCapacity > 0 && seatCapacity <= 30 ? seatCapacity : 30);
  mockClient.setP3Scenario(p3Scene);
  mockClient.setCinemaEnabled(p3Scene === null
    ? new URLSearchParams(location.search).get('cinema') === '1'
    : Number(p3Scene) <= 7);
}

type RecoveryDecision = 'RESUME' | 'VOID' | 'STOP';
type PendingDanger = { action: DashboardAction; decision?: RecoveryDecision };
type AdminSnapshotWithStreamDelay = AdminSnapshot & { streamDelay?: StreamDelaySnapshot };

function App() {
  const desktopBridge = window.stormArena;
  const isDesktop = desktopBridge !== undefined;
  const [overlayUrl, setOverlayUrl] = useState(() => overlayUrlFromLocation(location.href));
  const programOverlayUrl = useMemo(() => overlayUrlForRole(overlayUrl, 'program'), [overlayUrl]);
  const [desktopInfo, setDesktopInfo] = useState<StormArenaInfo | null>(null);
  const [wizardOpen, setWizardOpen] = useState(() => {
    try { return !isSetupComplete(localStorage); } catch { return true; }
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopAuthLoading, setDesktopAuthLoading] = useState(isDesktop);
  const [token, setToken] = useState(() => isDesktop ? '' : sessionStorage.getItem(TOKEN_KEY) ?? '');
  const moderationDataSource = useMemo(() => isMock ? undefined : createApiNameModerationDataSource(token.trim()), [token]);
  const moderationPolicyDataSource = useMemo(() => isMock ? undefined : createApiNameModerationPolicyDataSource(token.trim()), [token]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<AdminSnapshot | null>(null);
  const [cinemaEnabled, setCinemaEnabled] = useState(snapshot?.public.features?.cinema === true);
  useEffect(() => {
    if (snapshot) setCinemaEnabled(snapshot.public.features?.cinema === true);
  }, [snapshot?.public.features?.cinema]);
  const loadBoardView = useLoadBoard(snapshot);
  const sessionEnded = snapshot?.sessionStatus !== undefined && snapshot.sessionStatus !== 'OPEN';
  const [timerAnchor, setTimerAnchor] = useState({ serverTimeMs: Date.now(), offsetMs: 0 });
  const [now, setNow] = useState(Date.now());
  const [socketStatus, setSocketStatus] = useState<SocketStatus>('disconnected');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [needsSession, setNeedsSession] = useState(isMock);
  const [page, setPage] = useState<'live' | 'checks' | 'obs' | 'questions' | 'moderation' | 'hud' | 'theme' | 'winners' | 'cinema'>(p3Scene && Number(p3Scene) <= 7 ? 'cinema' : 'live');
  const [createMode, setCreateMode] = useState<'MOCK' | 'TIKTOK'>('MOCK');
  const [questionsPerRound, setQuestionsPerRound] = useState(15);
  const [speedBonusMax, setSpeedBonusMax] = useState(50);
  const [mcVoiceEnabled, setMcVoiceEnabled] = useState(true);
  const [mcVoiceStartWaitSeconds, setMcVoiceStartWaitSeconds] = useState(30);
  const [lobbySeatKeyword, setLobbySeatKeyword] = useState('free fire');
  const [mcVoicePreflight, setMcVoicePreflight] = useState<PreflightResponse['checks'][number] | null>(null);
  const [mcVoicePreflightState, setMcVoicePreflightState] = useState<'loading' | 'ready' | 'unavailable'>('ready');
  const mcVoicePreflightRequest = useRef(0);
  const [tiktokUsername, setTikTokUsername] = useState(() => {
    try { return localStorage.getItem(TIKTOK_USERNAME_KEY) ?? ''; } catch { return ''; }
  });
  const [approvedCountForCreation, setApprovedCountForCreation] = useState<number | null>(null);
  const [questionCountLoading, setQuestionCountLoading] = useState(false);
  const [questionReviewRevision, setQuestionReviewRevision] = useState(0);
  const [operatorId, setOperatorId] = useState('operator');
  const [pendingDanger, setPendingDanger] = useState<PendingDanger | null>(null);
  const [reason, setReason] = useState('');
  const [pendingEnvelope, setPendingEnvelope] = useState<CommandEnvelope | null>(null);
  const commandInFlightRef = useRef(false);
  const [acceptingSinceMs, setAcceptingSinceMs] = useState<number | null>(null);
  const disconnectRef = useRef<(() => void) | null>(null);

  const syncDashboardPageToMode = useCallback((mode: AppMode) => {
    setPage((current) => current === 'live' || current === 'cinema'
      ? mode === 'CINEMA' ? 'cinema' : 'live'
      : current);
  }, []);

  useEffect(() => {
    if (isMock) return;
    let active = true;
    void cinemaApi.getState().then((state) => {
      if (!active) return;
      setCinemaEnabled(true);
      syncDashboardPageToMode(state.appMode);
    }).catch(() => undefined);
    return () => { active = false; };
  }, [syncDashboardPageToMode]);

  useEffect(() => {
    try {
      if (tiktokUsername.trim()) localStorage.setItem(TIKTOK_USERNAME_KEY, tiktokUsername.trim());
      else localStorage.removeItem(TIKTOK_USERNAME_KEY);
    } catch {
      // Username is still usable for the current dashboard visit when storage is unavailable.
    }
  }, [tiktokUsername]);

  useEffect(() => {
    if (!needsSession || (!token.trim() && !isMock)) {
      setApprovedCountForCreation(null);
      setQuestionCountLoading(false);
      return;
    }
    let active = true;
    setQuestionCountLoading(true);
    setApprovedCountForCreation(null);
    void client.getQuestions(token.trim()).then((questions) => {
      if (active) setApprovedCountForCreation(approvedQuestionCount(questions));
    }).catch(() => {
      if (active) setApprovedCountForCreation(null);
    }).finally(() => {
      if (active) setQuestionCountLoading(false);
    });
    return () => { active = false; };
  }, [needsSession, token, questionReviewRevision]);

  useEffect(() => () => {
    mcVoicePreflightRequest.current += 1;
    disconnectRef.current?.();
  }, []);

  useEffect(() => {
    if (!sessionEnded) return;
    disconnectRef.current?.();
    disconnectRef.current = null;
    setSocketStatus('disconnected');
    setNeedsSession(true);
    setPage((current) => current === 'cinema' ? current : 'live');
    setPendingDanger(null);
    setPendingEnvelope(null);
  }, [sessionEnded]);

  const connectSession = useCallback((id: string, next: AdminSnapshot, auth: string) => {
    disconnectRef.current?.();
    setSessionId(id);
    setSnapshot(next);
    setTimerAnchor({ serverTimeMs: Date.now(), offsetMs: 0 });
    setNeedsSession(false);
    setError('');
    setSocketStatus('connecting');
    const preflightRequest = ++mcVoicePreflightRequest.current;
    setMcVoicePreflight(null);
    setMcVoicePreflightState('loading');
    void client.getPreflight(auth).then((preflight) => {
      if (mcVoicePreflightRequest.current !== preflightRequest) return;
      setMcVoicePreflight(preflight.checks.find((check) => check.id === 'mcVoice') ?? null);
      setMcVoicePreflightState('ready');
    }).catch(() => {
      if (mcVoicePreflightRequest.current === preflightRequest) setMcVoicePreflightState('unavailable');
    });
    disconnectRef.current = client.subscribe(auth, (nextSnapshot, serverTimeMs) => {
      setSnapshot(nextSnapshot);
      setTimerAnchor({ serverTimeMs, offsetMs: serverTimeMs - Date.now() });
    }, setSocketStatus);
  }, []);

  const connectWithToken = useCallback(async (auth: string, persistToken: boolean) => {
    const cleanToken = auth.trim();
    setToken(cleanToken);
    if (!isMock && !cleanToken) {
      setError('Nhập mã quản trị để kết nối.');
      setDesktopAuthLoading(false);
      return;
    }
    setBusy(true);
    setError('');
    if (!isMock && persistToken && shouldPersistAdminToken(desktopBridge)) {
      sessionStorage.setItem(TOKEN_KEY, cleanToken);
    }
    try {
      const openSession = await client.currentSession();
      try {
        const cinemaState = await cinemaApi.getState();
        setCinemaEnabled(true);
        syncDashboardPageToMode(cinemaState.appMode);
      }
      catch { /* A server without Cinema does not expose this optional endpoint. */ }
      if (openSession) {
        const next = await client.getState(cleanToken, openSession);
        connectSession(openSession, next, cleanToken);
      } else {
        setNeedsSession(true);
      }
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
      setDesktopAuthLoading(false);
    }
  }, [connectSession, desktopBridge, syncDashboardPageToMode]);

  useEffect(() => {
    if (!desktopBridge) return;
    let active = true;
    void Promise.all([
      adminTokenForRuntime(desktopBridge, ''),
      desktopBridge.getInfo().catch(() => null),
    ]).then(([auth, info]) => {
      if (!active) return;
      setDesktopInfo(info);
      setOverlayUrl(overlayUrlForRuntime(info, location.href));
      setToken(auth);
      if (!auth) {
        setError('Ứng dụng desktop chưa cung cấp mã quản trị. Khởi động lại ứng dụng rồi thử lại.');
        setDesktopAuthLoading(false);
        return;
      }
      void connectWithToken(auth, false);
    }).catch((cause: unknown) => {
      if (!active) return;
      setError(`Không thể khởi động dashboard desktop: ${errorText(cause)}`);
      setDesktopAuthLoading(false);
    });
    return () => { active = false; };
  }, [connectWithToken, desktopBridge]);

  useEffect(() => {
    if (!snapshot?.public.timer?.running && !snapshot?.roundStartWait) return;
    const interval = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(interval);
  }, [snapshot?.public.timer?.running, snapshot?.public.timer?.remainingMs, snapshot?.roundStartWait?.remainingMs, timerAnchor.serverTimeMs]);

  useEffect(() => {
    const retryAtMs = snapshot?.live.retryAtMs;
    if (retryAtMs === null || retryAtMs === undefined || retryAtMs <= Date.now()) return;
    const interval = window.setInterval(() => {
      const currentMs = Date.now();
      setNow(currentMs);
      if (currentMs >= retryAtMs) window.clearInterval(interval);
    }, 200);
    return () => window.clearInterval(interval);
  }, [snapshot?.live.retryAtMs]);

  useEffect(() => {
    if (snapshot?.public.state === 'ACCEPTING') setAcceptingSinceMs((value) => value ?? Date.now());
    else setAcceptingSinceMs(null);
  }, [snapshot?.public.state]);

  useEffect(() => {
    if (!isMock) return;
    let active = true;
    void client.currentSession().then(async (id) => {
      if (!active || !id) return;
      const next = await client.getState('', id);
      if (active) connectSession(id, next, '');
    }).catch((cause: unknown) => { if (active) setError(errorText(cause)); });
    return () => { active = false; };
  }, [connectSession]);

  async function connectToServer(event: React.FormEvent) {
    event.preventDefault();
    await connectWithToken(token, shouldPersistAdminToken(desktopBridge));
  }

  async function connectWizardToken(auth: string) {
    setToken(auth.trim());
    await connectWithToken(auth, shouldPersistAdminToken(desktopBridge));
  }

  function completeSetupWizard() {
    try {
      localStorage.setItem(SETUP_DONE_KEY, '1');
      setTikTokUsername(localStorage.getItem(TIKTOK_USERNAME_KEY) ?? '');
      setWizardOpen(false);
    } catch {
      setError('Không lưu được trạng thái hoàn tất trên thiết bị. Wizard có thể xuất hiện lại lần sau.');
      setWizardOpen(false);
    }
  }

  function startNewSession() {
    mcVoicePreflightRequest.current += 1;
    disconnectRef.current?.();
    disconnectRef.current = null;
    setSessionId(null);
    setSnapshot(null);
    setNeedsSession(true);
    setPage('live');
    setSocketStatus('disconnected');
    setError('');
    setNotice('');
    setPendingDanger(null);
    setPendingEnvelope(null);
    setReason('');
  }

  async function createSession(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const cleanToken = token.trim();
    if (!isMock && !cleanToken) {
      setError('Nhập mã quản trị để tạo phiên.');
      return;
    }
    if (createMode === 'TIKTOK' && !isValidTikTokUsername(tiktokUsername)) {
      setError('Nhập username TikTok hợp lệ (ví dụ @ten_tai_khoan hoặc URL LIVE).');
      return;
    }
    if (createMode === 'TIKTOK' && (approvedCountForCreation === null || !canCreateTikTokSession(approvedCountForCreation, questionsPerRound))) {
      setPage('questions');
      return;
    }
    const config = buildSessionConfig({
      mode: createMode,
      questionsPerRound,
      speedBonusMax,
      speedMultiplier: createMode === 'MOCK' ? Number(data.get('speedMultiplier')) : 1,
      mcVoiceEnabled,
      mcVoiceStartWaitMs: mcVoiceStartWaitSeconds * 1_000,
      lobbySeatKeyword,
      ...(createMode === 'TIKTOK' ? { tiktokUsername: tiktokUsername.trim() } : {}),
      ...(String(data.get('seed')).trim() ? { seed: Number(data.get('seed')) } : {}),
    });
    const request: CreateSessionRequest = { name: String(data.get('name') || 'Phiên LIVE').trim(), config };
    setBusy(true);
    setError('');
    try {
      try {
        const created = await client.createSession(cleanToken, request);
        connectSession(created.sessionId, created.snapshot, cleanToken);
      } catch (cause) {
        if (cause instanceof ApiError && cause.status === 409 && isRecord(cause.details) && typeof cause.details.sessionId === 'string') {
          const id = cause.details.sessionId;
          connectSession(id, await client.getState(cleanToken, id), cleanToken);
        } else {
          throw cause;
        }
      }
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  async function refreshSessionSnapshot() {
    if (!sessionId) return;
    const latest = await client.getState(token.trim(), sessionId);
    setSnapshot(latest);
    setTimerAnchor({ serverTimeMs: Date.now(), offsetMs: 0 });
  }

  async function submitEnvelope(envelope: CommandEnvelope) {
    if (!snapshot || !sessionId || commandInFlightRef.current) return;
    commandInFlightRef.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    let activeEnvelope = envelope;
    let staleRetries = 0;
    try {
      while (true) {
        setPendingEnvelope(activeEnvelope);
        const response = await client.sendCommand(token.trim(), sessionId, activeEnvelope);
        if (!response.result.ok && response.status === 409) {
          if (response.result.code === 'STALE_STATE_VERSION' && staleRetries === 0) {
            const latest = await client.getState(token.trim(), sessionId);
            setSnapshot(latest);
            setTimerAnchor({ serverTimeMs: Date.now(), offsetMs: 0 });
            if (canRetryStaleCommand(activeEnvelope.command.type, latest)) {
              activeEnvelope = buildCommandEnvelope(latest, activeEnvelope.command, activeEnvelope.operatorId);
              staleRetries += 1;
              continue;
            }
            setError('Trạng thái vừa đổi, lệnh không còn phù hợp');
          } else {
            setError(commandErrorMessage(409, response.result.message));
          }
          setPendingEnvelope(null);
          return;
        }
        if (!response.result.ok) {
          setError(commandErrorMessage(response.status, response.result.message));
          setPendingEnvelope(null);
          return;
        }

        setNotice(response.status === 202 && activeEnvelope.command.type === 'START_ROUND'
          ? 'Đang chờ chuẩn bị giọng đọc câu 1.'
          : 'Đã gửi lệnh.');
        setPendingEnvelope(null);
        await refreshSessionSnapshot();
        if (activeEnvelope.command.type === 'STOP'
          || (activeEnvelope.command.type === 'RESOLVE_RECOVERY' && activeEnvelope.command.decision === 'STOP')) {
          try {
            if (!await client.currentSession()) {
              setSnapshot((current) => current ? { ...current, sessionStatus: 'CLOSED' } : current);
            }
          } catch {
            // Keep the refreshed state when the current-session endpoint is temporarily unavailable.
          }
        }
        return;
      }
    } catch (cause) {
      if (activeEnvelope.command.type === 'STOP'
        || (activeEnvelope.command.type === 'RESOLVE_RECOVERY' && activeEnvelope.command.decision === 'STOP')) {
        try {
          if (!await client.currentSession()) {
            setSnapshot((current) => current ? { ...current, sessionStatus: 'CLOSED' } : current);
            setPendingEnvelope(null);
            return;
          }
        } catch {
          // Fall through to the regular connection error when session status is unknown.
        }
      }
      setError('Mất kết nối khi gửi lệnh. Có thể gửi lại bằng chính commandId này.');
    } finally {
      commandInFlightRef.current = false;
      setBusy(false);
    }
  }

  function beginAction(action: DashboardAction) {
    if (!snapshot) return;
    if (action.danger || DANGEROUS_COMMANDS.includes(action.type)) {
      setReason('');
      setPendingDanger({ action });
      return;
    }
    const enabled = action.type === 'SET_AUTO_MODE' ? !snapshot.autoMode : undefined;
    const command = commandForAction(action, snapshot, undefined, enabled);
    void submitEnvelope(buildCommandEnvelope(snapshot, command, operatorId));
  }

  function setLobbyAutoStart(enabled: boolean) {
    if (!snapshot || snapshot.public.state !== 'LOBBY') return;
    const action: DashboardAction = { type: 'SET_LOBBY_AUTO_START', label: 'Tự bắt đầu khi đủ ghế' };
    const command = commandForAction(action, snapshot, undefined, enabled);
    void submitEnvelope(buildCommandEnvelope(snapshot, command, operatorId));
  }

  function startRoundImmediately() {
    if (!snapshot) return;
    const action: DashboardAction = { type: 'START_ROUND', label: 'Bắt đầu vòng' };
    const command = { ...commandForAction(action, snapshot), startImmediately: true };
    void submitEnvelope(buildCommandEnvelope(snapshot, command, operatorId));
  }

  function openRecovery(decision: RecoveryDecision) {
    const label = decision === 'RESUME' ? 'Tiếp tục phiên' : decision === 'VOID' ? 'Huỷ câu hiện tại' : 'Dừng phiên';
    setReason('');
    setPendingDanger({ action: { type: 'RESOLVE_RECOVERY', label, danger: true }, decision });
  }

  function confirmDanger(event: React.FormEvent) {
    event.preventDefault();
    if (!pendingDanger || !snapshot || reason.trim().length < 3) return;
    let command: CommandBody;
    if (pendingDanger.action.type === 'RESOLVE_RECOVERY') {
      command = { type: 'RESOLVE_RECOVERY', decision: pendingDanger.decision ?? 'STOP', reason: reason.trim() };
    } else {
      command = commandForAction(pendingDanger.action, snapshot, reason.trim());
    }
    setPendingDanger(null);
    void submitEnvelope(buildCommandEnvelope(snapshot, command, operatorId));
  }

  async function controlSimulator(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sessionId) return;
    const data = new FormData(event.currentTarget);
    const request: SimulatorRequest = {
      action: snapshot?.simulator?.running ? 'STOP' : 'START',
      players: Number(data.get('players')),
      accuracy: Number(data.get('accuracy')),
      participation: Number(data.get('participation')),
      spamRate: 0.15,
      noiseRate: 0.1,
      seed: 20261111,
    };
    await runRequest(() => client.controlSimulator(token.trim(), sessionId, request), 'Đã cập nhật mô phỏng.');
  }

  async function controlConnection(action: 'LOSE' | 'RESTORE') {
    if (!sessionId) return;
    await runRequest(() => client.controlConnection(token.trim(), sessionId, action), action === 'LOSE' ? 'Đã mô phỏng mất kết nối.' : 'Đã khôi phục kết nối nguồn.');
  }

  async function controlSource(action: SourceControlAction) {
    if (!sessionId) return;
    const labels: Record<SourceControlAction, string> = { CONNECT: 'Đã yêu cầu kết nối nguồn.', DISCONNECT: 'Đã ngắt nguồn comment.', RECONNECT: 'Đã yêu cầu kết nối lại nguồn.' };
    await runRequest(async () => {
      const result = await client.controlSource(token.trim(), sessionId, action);
      if (!result.ok) throw new Error(result.health.detail ?? `Không thể thực hiện ${action}.`);
      return result;
    }, labels[action]);
  }

  async function sendManualComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sessionId) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    await runRequest(() => client.sendComment(token.trim(), sessionId, {
      userId: String(data.get('userId')).trim(),
      displayName: String(data.get('displayName')).trim(),
      text: String(data.get('text')).trim(),
    }), 'Đã gửi bình luận mô phỏng.');
    form.reset();
  }

  async function runRequest<T>(request: () => Promise<T>, success: string) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await request();
      setNotice(success);
      await refreshSessionSnapshot();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }

  const actions = useMemo(() => snapshot ? actionsFor(snapshot) : [], [snapshot]);
  const lobbyOccupiedSeats = snapshot?.public.audience?.seats.filter((seat) => seat.occupant !== null).length ?? 0;
  const lobbySeatCapacity = snapshot?.public.audience?.seats.length ?? 0;
  const recoveryPending = snapshot?.recoveryPending ?? false;
  const timerRemainingMs = snapshot?.public.timer
    ? Math.max(0, snapshot.public.timer.remainingMs - Math.max(0, now + timerAnchor.offsetMs - timerAnchor.serverTimeMs))
    : null;
  const roundStartWaitRemainingMs = snapshot?.roundStartWait
    ? Math.max(0, snapshot.roundStartWait.remainingMs - Math.max(0, now + timerAnchor.offsetMs - timerAnchor.serverTimeMs))
    : null;
  const isTikTokAccepting = snapshot?.config.mode === 'TIKTOK' && snapshot.public.state === 'ACCEPTING';
  const silentWarning = Boolean(snapshot && isTikTokAccepting && hasSilentAcceptingWarning(snapshot.public.state, snapshot.live.lastCommentAtMs, acceptingSinceMs, now));
  const latencyWarning = Boolean(snapshot && isTikTokAccepting && hasHighSourceLatencyWarning(snapshot.public.state, snapshot.live.sourceLatencyP95Ms));
  const retryWait = snapshot?.config.mode === 'TIKTOK' ? formatRetryWait(snapshot.live.retryAtMs, now) : null;
  const transportLabel = snapshot?.live.transport === 'WEBSOCKET' ? 'WebSocket'
    : snapshot?.live.transport === 'POLLING' ? 'Polling' : 'Chưa xác định';
  const formatMs = (value: number | null) => value === null ? '—' : `${Math.round(value).toLocaleString('vi-VN')} ms`;
  const formatRate = (value: number) => `${value.toFixed(1)} / giây`;
  const formatDuration = (value: number) => {
    const seconds = Math.floor(value / 1_000);
    return `${Math.floor(seconds / 60)} phút ${seconds % 60} giây`;
  };

  return <main className={'app-shell' + (page === 'cinema' ? ' cinema-app-shell' : '')}>
    <header className="topbar">
      <div className="brand"><span className="brand-mark">NT</span><div><b className="brand-product-name">NHÀ THÔNG THÁI</b><span className="brand-product-tagline">FREE FIRE · LIVE CONTROL</span></div></div>
      <div className="topbar-right">
        {cinemaEnabled && <ModeSwitch enabled={cinemaEnabled} token={token.trim()} onChanged={(mode) => setPage(mode === 'CINEMA' ? 'cinema' : 'live')} />}
        {!wizardOpen && ((snapshot && sessionId) || needsSession) && <nav className="page-nav" aria-label="Các trang điều hành">
          <button className={page === 'live' ? 'is-active' : ''} type="button" aria-current={page === 'live' ? 'page' : undefined} onClick={() => setPage('live')}>Live Control</button>
          <button className={page === 'checks' ? 'is-active' : ''} type="button" aria-current={page === 'checks' ? 'page' : undefined} onClick={() => setPage('checks')}>Kiểm tra kết nối</button>
          <button className={page === 'obs' ? 'is-active' : ''} type="button" aria-current={page === 'obs' ? 'page' : undefined} onClick={() => setPage('obs')}>OBS / LIVE Studio</button>
          <button className={page === 'questions' ? 'is-active' : ''} type="button" aria-current={page === 'questions' ? 'page' : undefined} onClick={() => setPage('questions')}>Duyệt câu hỏi</button>
          <button className={page === 'moderation' ? 'is-active' : ''} type="button" aria-current={page === 'moderation' ? 'page' : undefined} onClick={() => setPage('moderation')}>Kiểm duyệt tên</button>
          <button className={page === 'hud' ? 'is-active' : ''} type="button" aria-current={page === 'hud' ? 'page' : undefined} onClick={() => setPage('hud')}>Giao diện HUD</button>
          <button className={page === 'theme' ? 'is-active' : ''} type="button" aria-current={page === 'theme' ? 'page' : undefined} onClick={() => setPage('theme')}>Giao diện / Theme</button>
          <button className={page === 'winners' ? 'is-active' : ''} type="button" aria-current={page === 'winners' ? 'page' : undefined} onClick={() => setPage('winners')}>Người thắng</button>
          {cinemaEnabled && <button className={page === 'cinema' ? 'is-active' : ''} type="button" aria-current={page === 'cinema' ? 'page' : undefined} onClick={() => setPage('cinema')}>Cinema</button>}
        </nav>}
        <span className={`mode-pill ${isMock ? 'mode-mock' : ''}`}>{isMock ? 'MOCK · DEMO' : 'LOCAL SERVER'}</span>
        {sessionId && <span className={`socket-pill socket-${socketStatus}`}><i />{socketLabel(socketStatus)}</span>}
        <div className="header-menu">
          <button className="secondary-button" type="button" aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>Menu</button>
          {menuOpen && <div className="header-menu-popover" role="menu"><button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setWizardOpen(true); }}>Mở lại trình hướng dẫn</button></div>}
        </div>
      </div>
    </header>

    {wizardOpen ? <SetupWizard
      client={client}
      token={token.trim()}
      isDesktop={isDesktop}
      isMock={isMock}
      desktopInfo={desktopInfo}
      overlayUrl={overlayUrl}
      programOverlayUrl={programOverlayUrl}
      obsGuide={<ObsGuidePage client={client} token={token.trim()} overlayClients={snapshot?.overlay.clients ?? 0} overlayUrl={overlayUrl} programOverlayUrl={programOverlayUrl} desktopInfo={desktopInfo} />}
      onConnectToken={connectWizardToken}
      onFinish={completeSetupWizard}
      onDismiss={() => setWizardOpen(false)}
    /> : page === 'cinema' && cinemaEnabled ? <CinemaPage token={token.trim()} client={client} snapshot={snapshot} isMock={isMock} /> : page === 'winners' ? <WinnersPage client={client} token={token.trim()} /> : snapshot && sessionId ? <>
      <section className="session-heading">
        <div><span className="eyebrow">ĐIỀU KHIỂN PHIÊN</span><h1>{snapshot.config.mode === 'MOCK' ? 'Phiên MOCK' : 'Phiên LIVE'}</h1></div>
        <div className="session-meta"><span>ID <b>{sessionId}</b></span><span>Phiên bản <b>{snapshot.public.stateVersion}</b></span><span>Round <b>{snapshot.public.round?.roundNumber ?? '—'}</b></span><span>Điểm tối đa/vòng <b>{maxRoundScore(snapshot.config.questionsPerRound, snapshot.config.speedBonusMax, snapshot.config.scoringMode).toLocaleString('vi-VN')}</b></span></div>
      </section>
      {error && <div className="alert alert-error" role="alert">{error}<button type="button" onClick={() => setError('')} aria-label="Đóng">×</button></div>}
      {snapshot.error?.code === 'MC_VOICE_QUESTION_SKIPPED' && <div className="alert alert-error" data-testid="mc-voice-question-warning" role="alert">{snapshot.error.message}</div>}
      {notice && <div className="alert alert-success" role="status">{notice}<button type="button" onClick={() => setNotice('')} aria-label="Đóng">×</button></div>}
      {pendingEnvelope && <button className="retry-button" type="button" disabled={busy} onClick={() => void submitEnvelope(pendingEnvelope)}>Gửi lại lệnh cùng commandId</button>}

      {recoveryPending && <section className="recovery-banner">
        <div><b>Hệ thống vừa khởi động lại</b><span>Phiên đang chờ operator quyết định.</span></div>
        <div className="recovery-actions">
          <button type="button" onClick={() => openRecovery('RESUME')}>Tiếp tục</button>
          <button type="button" onClick={() => openRecovery('VOID')}>Huỷ câu</button>
          <button type="button" className="danger-button" onClick={() => openRecovery('STOP')}>Dừng</button>
        </div>
      </section>}

      {page === 'theme' ? <ThemePage client={client} token={token.trim()} isMock={isMock} gameState={snapshot.public.state} /> : page === 'hud' ? <HudSettingsPage client={client} token={token.trim()} overlayUrl={overlayUrl} isMock={isMock} /> : page === 'questions' ? <QuestionReviewPage client={client} token={token.trim()} questionsPerRound={questionsPerRound} onQuestionsPerRoundChange={setQuestionsPerRound} onQuestionsChanged={() => setQuestionReviewRevision((revision) => revision + 1)} /> : page === 'moderation' ? <NameModerationPage overlayUrl={overlayUrl} isMock={isMock} dataSource={moderationDataSource} policyDataSource={moderationPolicyDataSource} /> : page === 'live' ? sessionEnded ? <section className="page-content closed-session" data-testid="closed-session">
        <div className="page-heading"><div><span className="eyebrow">LIVE CONTROL</span><h2>Phiên đã kết thúc</h2><p>Phiên này đã đóng. Bạn có thể tạo phiên mới với các lựa chọn hiện tại.</p></div></div>
        <button className="primary-button" type="button" onClick={startNewSession}>Tạo phiên mới</button>
      </section> : <div className="dashboard-grid">
        <div className="main-column">
          <section className="panel state-panel">
            <div className="panel-title"><div><span className="eyebrow">TRẠNG THÁI HIỆN TẠI</span><h2>{stateName(snapshot.public.state)}</h2></div><span className={`state-chip state-${snapshot.public.state.toLowerCase()}`}>{sceneName(snapshot.public.state, snapshot.public.scene)}</span></div>
            <div className="state-metrics">
              <Metric label="CÂU HỎI" value={`${(snapshot.public.round?.questionIndex ?? 0) + 1} / ${snapshot.public.round?.questionCount ?? snapshot.config.questionsPerRound}`} />
              <Metric label="THỜI GIAN" value={timerRemainingMs === null ? '—' : `${Math.ceil(timerRemainingMs / 1000)}s`} />
              <Metric label="ĐÃ TRẢ LỜI" value={snapshot.public.answerCount} />
              <Metric label="NGƯỜI THAM GIA" value={snapshot.public.participantCount} />
            </div>
            <div className="mc-voice-session-status" role="status" data-testid="mc-voice-session-status">
              <span>Giọng MC <b>{snapshot.config.mcVoiceEnabled === true ? 'Bật' : 'Tắt'}</b></span>
              <small>{mcVoicePreflightState === 'loading' ? 'Đang đọc preflight mcVoice…' : mcVoicePreflightState === 'unavailable' ? 'Không đọc được preflight mcVoice.' : mcVoicePreflight ? `Preflight mcVoice: ${preflightStatusName(mcVoicePreflight.status)} · ${mcVoicePreflight.reason}` : 'Chưa có kết quả preflight mcVoice.'}</small>
            </div>
            <div className="mc-status" data-testid="mc-bubble"><span className="mc-mark">MC</span><div><small>MC KELLY · {snapshot.public.mc.state.toUpperCase()}</small><p>{snapshot.public.mc.bubble}</p></div></div>
            <McChatPanel client={client} token={token.trim()} snapshot={snapshot} isMock={isMock} />
            <div className="connection-line"><span className={`connection-dot connection-${snapshot.public.connection.toLowerCase()}`} />Nguồn bình luận <b>{connectionName(snapshot.public.connection)}</b><span className="connection-spacer" />WebSocket <b>{socketLabel(socketStatus)}</b></div>
            <div className="operator-answer"><div><small>ĐÁP ÁN ĐÚNG · CHỈ HIỂN THỊ CHO OPERATOR</small><strong>{snapshot.current?.correctOptionId ?? '—'}</strong></div><span>{snapshot.public.question?.options.find((option) => option.id === snapshot.current?.correctOptionId)?.text ?? 'Chưa có câu hỏi đang mở'}</span></div>
            <div className="answer-distribution"><b>Phân bố A / B / C / D</b><div>{(['A', 'B', 'C', 'D'] as const).map((option) => <span key={option}><i>{option}</i><strong>{snapshot.current?.optionCounts[option] ?? 0}</strong></span>)}</div></div>
          </section>

          <section className="panel connection-manager" data-testid="connection-manager">
            <div className="panel-title"><div><span className="eyebrow">V3.1 · NGUỒN COMMENT</span><h2>Connection Manager</h2></div><span className={`connection-status-badge tone-${connectionStatusTone(snapshot.live.status)}`}>{connectionStatusLabel(snapshot.live.status)}</span></div>
            {snapshot.config.mode === 'TIKTOK' && <div className="tiktok-account"><small>TIKTOK ACCOUNT</small><b>{displayTikTokUsername(snapshot.config.tiktokUsername)}</b></div>}
            <div className="connection-facts">
              <div><small>NGUỒN</small><b>{snapshot.live.source === 'MOCK' ? 'MOCK' : 'TikTok LIVE'}</b></div>
              <div><small>KẾT NỐI TỪ</small><b>{snapshot.live.connectedSinceMs === null ? '—' : new Date(snapshot.live.connectedSinceMs).toLocaleString('vi-VN')}</b></div>
              <div><small>COMMENT GẦN NHẤT</small><b data-testid="last-comment-age">{formatTimeAgo(snapshot.live.lastCommentAtMs, now)}</b></div>
              <div><small>TỔNG COMMENT</small><b>{snapshot.live.commentsReceived}</b></div>
              <div><small>SỐ LẦN KẾT NỐI LẠI</small><b>{snapshot.live.reconnects}</b></div>
              {snapshot.config.mode === 'TIKTOK' && <>
                <div><small>TRANSPORT</small><b data-testid="live-transport">{transportLabel}</b></div>
                <div><small>COMMENT / GIÂY · TỔNG (5 GIÂY)</small><b data-testid="comment-rate-total">{formatRate(snapshot.live.commentsPerSecondTotal)}</b></div>
                <div><small>COMMENT / GIÂY · CÂU HIỆN TẠI (5 GIÂY)</small><b data-testid="comment-rate-question">{formatRate(snapshot.live.commentsPerSecondQuestion)}</b></div>
                <div><small>ĐỘ TRỄ NGUỒN P50 / P95</small><b data-testid="source-latency">{formatMs(snapshot.live.sourceLatencyP50Ms)} / {formatMs(snapshot.live.sourceLatencyP95Ms)}</b></div>
                <div><small>KẾT NỐI LẠI VÒNG NÀY</small><b>{snapshot.live.reconnectsThisRound}</b></div>
                <div><small>THỜI GIAN MẤT KẾT NỐI · VÒNG NÀY</small><b>{formatDuration(snapshot.live.downtimeMsThisRound)}</b></div>
              </>}
            </div>
            {snapshot.config.mode === 'TIKTOK' && <StreamDelayCard
              client={client}
              token={token.trim()}
              sessionId={sessionId}
              streamDelay={(snapshot as AdminSnapshotWithStreamDelay).streamDelay}
              disabled={busy || snapshot.sessionStatus !== 'OPEN'}
              onSaved={(streamDelay) => setSnapshot((current) => current
                ? { ...current, streamDelay } as AdminSnapshot
                : current)}
            />}
            {snapshot.config.mode === 'TIKTOK' && <div className={`tiktok-live-state ${snapshot.live.status === 'CONNECTED' ? 'is-live' : ''}`} role="status"><b>{snapshot.live.status === 'CONNECTED' ? 'Đang LIVE' : 'Chưa LIVE'}</b><span>{snapshot.live.status === 'CONNECTED' ? 'Đang nhận bình luận từ TikTok LIVE.' : snapshot.live.detail ?? 'Nguồn TikTok chưa kết nối. Bấm Kết nối để kiểm tra trạng thái LIVE.'}</span></div>}
            {retryWait && <div className="source-detail" role="status" data-testid="tiktok-retry-wait">{retryWait} · Không tự kết nối lại trong thời gian này.</div>}
            {snapshot.live.detail && snapshot.config.mode !== 'TIKTOK' && <div className="source-detail" role="status">{snapshot.live.detail}</div>}
            {silentWarning && <div className="quiet-warning" role="status"><b>Chưa nhận bình luận mới trong hơn 5 giây</b><span>Kiểm tra kết nối WebSocket, trạng thái LIVE và cấu hình dịch vụ ký.</span></div>}
            {latencyWarning && <div className="quiet-warning" role="status"><b>Độ trễ nguồn p95 vượt 3 giây</b><span>Kiểm tra mạng và độ trễ của nguồn; số đo chỉ quan sát, không đổi ngưỡng trả lời.</span></div>}
            {snapshot.config.mode === 'TIKTOK' && snapshot.live.status !== 'CONNECTED' && <div className="source-detail" data-testid="round-rejections">Lý do bị loại trong vòng: {Object.entries(snapshot.live.rejectedThisRound).filter(([, count]) => count > 0).map(([reason, count]) => `${reason} ${count}`).join(' · ') || 'chưa có'} · ghi log {snapshot.live.rawRecordingEnabled ? 'đang bật (đã băm ID)' : 'đang tắt'}</div>}
            <div className="source-actions">
              <button type="button" className="primary-button" disabled={busy || retryWait !== null} onClick={() => void controlSource('CONNECT')}>Kết nối</button>
              <button type="button" className="secondary-button" disabled={busy} onClick={() => void controlSource('DISCONNECT')}>Ngắt</button>
              <button type="button" className="secondary-button" disabled={busy || retryWait !== null} onClick={() => void controlSource('RECONNECT')}>Kết nối lại</button>
            </div>
            {snapshot.config.mode === 'TIKTOK' && <p className="connector-note">Kết nối bằng connector cộng đồng; trạng thái nguồn và chi tiết kết nối do server cung cấp.</p>}
          </section>

          <section className="panel actions-panel">
            <div className="panel-title"><div><span className="eyebrow">ĐIỀU HÀNH</span><h2>Lệnh an toàn</h2></div><label className="operator-input">Operator ID<input value={operatorId} onChange={(event) => setOperatorId(event.target.value)} maxLength={100} /></label></div>
            <div className="action-buttons">
              {actions.map((action) => <button key={action.type} type="button" className="primary-button" disabled={busy || snapshot.sessionStatus !== 'OPEN' || (action.type === 'START_ROUND' && !!snapshot.roundStartWait)} onClick={() => beginAction(action)}>
                {action.type === 'SET_AUTO_MODE' ? (snapshot.autoMode ? 'Tắt Auto' : 'Bật Auto') : action.label}
              </button>)}
              {snapshot.public.state === 'CONNECTION_INTERRUPTED' && <button className="primary-button" type="button" disabled={busy || snapshot.sessionStatus !== 'OPEN'} onClick={() => beginAction({ type: 'RESUME', label: 'Tiếp tục' })}>Tiếp tục</button>}
              {snapshot.public.state === 'ERROR' && <button className="primary-button" type="button" onClick={() => beginAction({ type: 'STOP', label: 'Dừng phiên', danger: true })}>Dừng phiên</button>}
            </div>
            {snapshot.public.state === 'LOBBY' && <div className="lobby-auto-start" data-testid="lobby-auto-start-control">
              <label><input type="checkbox" aria-label="Tự bắt đầu khi đủ ghế" checked={snapshot.autoStartWhenAudienceFull} disabled={busy || snapshot.sessionStatus !== 'OPEN'} onChange={(event) => setLobbyAutoStart(event.currentTarget.checked)} /> Tự bắt đầu khi đủ ghế</label>
              <span role="status" data-testid="lobby-seat-status">{lobbySeatCapacity > 0 && lobbyOccupiedSeats >= lobbySeatCapacity ? 'Đã đủ ghế' : `Đã ngồi ${lobbyOccupiedSeats}/${lobbySeatCapacity}`}</span>
              {snapshot.public.lobbyCountdown && <div className="lobby-auto-start-countdown" role="status" data-testid="lobby-auto-start-countdown">Vào trận sau {Math.ceil(snapshot.public.lobbyCountdown.remainingMs / 1_000)}… <button type="button" className="secondary-button" disabled={busy} onClick={() => setLobbyAutoStart(false)}>Huỷ đếm ngược</button></div>}
            </div>}
            {snapshot.roundStartWait && roundStartWaitRemainingMs !== null && <div className="round-start-wait" role="status" data-testid="round-start-voice-wait">
              <div><b>Đang chuẩn bị giọng đọc câu 1</b><span>Vòng tự bắt đầu sau tối đa {Math.ceil(roundStartWaitRemainingMs / 1_000)} giây.</span></div>
              <progress aria-label="Tiến độ chờ giọng đọc câu 1" max={snapshot.roundStartWait.durationMs} value={snapshot.roundStartWait.durationMs - roundStartWaitRemainingMs} />
              <div className="round-start-wait-actions">
                <button type="button" className="secondary-button" disabled={busy} onClick={() => beginAction({ type: 'PAUSE', label: 'Tạm dừng' })}>Tạm dừng</button>
                <button type="button" className="secondary-button" disabled={busy} onClick={startRoundImmediately}>Bắt đầu ngay</button>
              </div>
            </div>}
            <div className="danger-actions"><span>HÀNH ĐỘNG CẦN LÝ DO</span>{dangerousActions.map((action) => {
              const state = snapshot.public.state;
              const allowed = action.type === 'STOP' ? snapshot.sessionStatus === 'OPEN'
                : action.type === 'RESTART_ROUND' ? ['LOBBY', 'PREPARE', 'ACCEPTING', 'REVEAL', 'LEADERBOARD', 'ROUND_END', 'VICTORY', 'INTERMISSION', 'PAUSED'].includes(state)
                  : ['PREPARE', 'ACCEPTING', 'REVEAL', 'PAUSED', 'CONNECTION_INTERRUPTED'].includes(state);
              return <button key={action.type} type="button" disabled={!allowed || busy} onClick={() => beginAction(action)}>{action.label}</button>;
            })}</div>
          </section>

          <section className="panel simulator-panel">
            <div className="panel-title"><div><span className="eyebrow">CHỈ DÙNG TRONG MOCK</span><h2>Giả lập tương tác</h2></div><span className={`simulator-status ${snapshot.simulator?.running ? 'is-running' : ''}`}>{snapshot.simulator?.running ? `ĐANG CHẠY · ${snapshot.simulator.players} người` : 'ĐANG TẮT'}</span></div>
            <form className="simulator-form" onSubmit={(event) => void controlSimulator(event)}>
              <label>Số người<input name="players" type="number" min={1} max={20_000} defaultValue={100} /></label>
              <label>Độ chính xác<input name="accuracy" type="number" min={0} max={1} step={0.05} defaultValue={0.6} /></label>
              <label>Tỉ lệ tham gia<input name="participation" type="number" min={0} max={1} step={0.05} defaultValue={0.9} /></label>
              <button type="submit" className={snapshot.simulator?.running ? 'secondary-button' : 'primary-button'} disabled={busy}>{snapshot.simulator?.running ? 'Dừng mô phỏng' : 'Bắt đầu mô phỏng'}</button>
            </form>
            <div className="split-controls"><button type="button" className="secondary-button" disabled={busy || snapshot.public.connection !== 'CONNECTED'} onClick={() => void controlConnection('LOSE')}>Rớt kết nối</button><button type="button" className="secondary-button" disabled={busy || snapshot.public.connection === 'CONNECTED'} onClick={() => void controlConnection('RESTORE')}>Có kết nối lại</button></div>
            <form className="comment-form" onSubmit={(event) => void sendManualComment(event)}>
              <span className="form-section-label">GỬI BÌNH LUẬN TAY</span>
              <label>User ID<input name="userId" required maxLength={200} defaultValue="demo-viewer-01" /></label>
              <label>Tên hiển thị<input name="displayName" required maxLength={400} defaultValue="Người xem DEMO" /></label>
              <label>Nội dung<input name="text" required maxLength={2000} placeholder="A, B, C hoặc D" /></label>
              <button className="secondary-button" disabled={busy}>Gửi bình luận</button>
            </form>
          </section>
        </div>

        <aside className="side-column">
          {loadBoardView && <LoadBoard view={loadBoardView} variant="quiz" />}
          <section className="panel leaderboard-panel"><div className="panel-title"><div><span className="eyebrow">{leaderboardLabel(snapshot.public.state, snapshot.public.scene, snapshot.public.leaderboard?.kind)}</span><h2>Top 10</h2></div><span className="muted">{snapshot.public.leaderboard?.entries.length ?? 0} người</span></div>
            {snapshot.public.leaderboard?.entries.length ? <div className="dashboard-leaderboard">{snapshot.public.leaderboard.entries.slice(0, 10).map((entry) => <div className="dashboard-leaderboard-row" key={entry.playerId}><b>{entry.rank}{entry.tied && <small>ĐỒNG HẠNG</small>}</b><span>{entry.safeDisplayName}</span><strong>{entry.score.toLocaleString('vi-VN')}<small>{entry.correctCount} đúng</small></strong></div>)}</div> : <p className="empty-state">Bảng xếp hạng xuất hiện sau khi bắt đầu chơi.</p>}
            <div className="overlay-links"><a href={overlayUrl} target="_blank" rel="noreferrer">Mở overlay ↗</a><a href={`${overlayUrl}?guides=1`} target="_blank" rel="noreferrer">Overlay + lưới ↗</a></div>
          </section>

          <section className="panel diagnostics-panel"><div className="panel-title"><div><span className="eyebrow">GIÁM SÁT</span><h2>Chẩn đoán</h2></div></div>
            <div className="ingest-metrics"><span>Nhận <b>{snapshot.metrics.received}</b></span><span>Chấp nhận <b>{snapshot.metrics.accepted}</b></span><span>Từ chối <b>{Object.values(snapshot.metrics.rejected).reduce((sum, value) => sum + value, 0)}</b></span></div>
            {!!snapshot.persistenceWarning?.pendingRows && <p className="persistence-warning" role="status" data-testid="persistence-warning">Ghi dữ liệu chậm {snapshot.persistenceWarning.pendingRows.toLocaleString('vi-VN')} dòng</p>}
            <div className="rejection-list"><b>Lý do từ chối gần đây</b>{snapshot.recentRejections.slice(0, 20).length ? snapshot.recentRejections.slice(0, 20).map((item, index) => <div key={`${item.atMs}-${index}`}><span>{rejectName(item.reason)}</span><time>{new Date(item.atMs).toLocaleTimeString('vi-VN')}</time></div>) : <p>Chưa có sự kiện bị từ chối.</p>}</div>
            <div className={`pool-warning ${snapshot.pool.lowPoolWarning ? 'is-warning' : ''}`}><span>{snapshot.pool.lowPoolWarning ? '⚠' : '✓'}</span><div><b>{snapshot.pool.lowPoolWarning ? 'Kho câu hỏi sắp cạn' : 'Kho câu hỏi sẵn sàng'}</b><small>{snapshot.pool.unusedInSession} câu còn dùng · cần {snapshot.pool.requiredNextRound} câu/vòng</small></div></div>
            <details className="metrics-details"><summary>Chi tiết theo lý do</summary>{Object.entries(snapshot.metrics.rejected).map(([key, value]) => <div key={key}><span>{rejectName(key)}</span><b>{value}</b></div>)}</details>
          </section>
          <section className="panel safe-zone-panel"><div className="panel-title"><div><span className="eyebrow">PREVIEW</span><h2>Vùng an toàn</h2></div></div><p>Preset thử nghiệm — không phải số chính thức TikTok.</p><div className="safe-values"><span>Trên <b>{snapshot.public.safeZone.top}px</b></span><span>Dưới <b>{snapshot.public.safeZone.bottom}px</b></span><span>Phải <b>{snapshot.public.safeZone.right}px</b></span></div></section>
        </aside>
      </div> : page === 'checks'
        ? <ConnectionChecksPage client={client} token={token.trim()} />
        : <ObsGuidePage client={client} token={token.trim()} overlayClients={snapshot.overlay.clients} overlayUrl={overlayUrl} programOverlayUrl={programOverlayUrl} desktopInfo={desktopInfo} />}
    </> : page === 'theme' ? <ThemePage client={client} token={token.trim()} isMock={isMock} /> : page === 'questions' ? <QuestionReviewPage client={client} token={token.trim()} questionsPerRound={questionsPerRound} onQuestionsPerRoundChange={setQuestionsPerRound} onQuestionsChanged={() => setQuestionReviewRevision((revision) => revision + 1)} /> : page === 'hud' ? <HudSettingsPage client={client} token={token.trim()} overlayUrl={overlayUrl} isMock={isMock} /> : page === 'moderation' ? <NameModerationPage overlayUrl={overlayUrl} isMock={isMock} dataSource={moderationDataSource} policyDataSource={moderationPolicyDataSource} /> : <section className="entry-layout">
      <div className="entry-card">
        <span className="eyebrow">TIKTOK LIVE QUIZ</span><h1>{needsSession ? (createMode === 'MOCK' ? 'Tạo phiên MOCK' : 'Tạo phiên TikTok LIVE') : 'Kết nối điều khiển'}</h1>
        <p>{isMock ? 'Môi trường thử nghiệm trong trình duyệt. Không cần server.' : 'Kết nối tới server cục bộ để điều khiển phiên quiz.'}</p>
        {isDesktop && desktopAuthLoading && <p className="desktop-auth-status" role="status">Đang kết nối ứng dụng desktop…</p>}
        {!isMock && !isDesktop && <form className="entry-form" onSubmit={(event) => void connectToServer(event)}>
          <label>Mã quản trị<input type="password" autoComplete="current-password" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Dán mã từ data/admin-token.txt" /></label>
          <button className="primary-button" disabled={busy}>{busy ? 'Đang kết nối…' : 'Kết nối'}</button>
        </form>}
        {needsSession && <form className="create-form" onSubmit={(event) => void createSession(event)}>
          <div className="create-mode-picker" role="group" aria-label="Chế độ phiên">
            <button className={createMode === 'MOCK' ? 'is-selected' : ''} type="button" aria-pressed={createMode === 'MOCK'} onClick={() => setCreateMode('MOCK')}>Mock</button>
            <button className={createMode === 'TIKTOK' ? 'is-selected' : ''} type="button" aria-pressed={createMode === 'TIKTOK'} onClick={() => setCreateMode('TIKTOK')}>TikTok LIVE</button>
          </div>
          <label>Tên phiên<input name="name" maxLength={100} defaultValue="Phiên DEMO" /></label>
          <label>Từ khóa giành ghế<input aria-label="Từ khóa giành ghế" maxLength={80} value={lobbySeatKeyword} onChange={(event) => setLobbySeatKeyword(event.target.value)} /><small>Người xem bình luận cụm này trong sảnh để vào ghế; mặc định “free fire”.</small></label>
          <div className={`form-row ${createMode === 'TIKTOK' ? 'single-column' : ''}`}><label>Số câu mỗi vòng<select name="questionCount" value={questionsPerRound} onChange={(event) => setQuestionsPerRound(Number(event.target.value))}><option value="10">10 câu</option><option value="15">15 câu</option><option value="20">20 câu</option></select></label>{createMode === 'MOCK' && <label>Tốc độ MOCK<select name="speedMultiplier" defaultValue="1">{Array.from({ length: 20 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}×</option>)}</select></label>}</div>
          <label>Thưởng tốc độ tối đa<input name="speedBonusMax" type="number" min="0" max="500" step="1" value={speedBonusMax} onChange={(event) => setSpeedBonusMax(Number(event.target.value))} /></label>
          <p className="speed-bonus-note">Giảm dần từ lúc mở câu tới hết giờ; người xem mạng chậm có thể bị thiệt — đặt 0 để tắt.</p>
          <div className="score-cap-preview"><b>Điểm tối đa/vòng (Kahoot): {maxRoundScore(questionsPerRound, speedBonusMax, 'KAHOOT').toLocaleString('vi-VN')}</b><small>Classic: {questionsPerRound} × (100 + {speedBonusMax}) + 180 = {maxRoundScore(questionsPerRound, speedBonusMax, 'CLASSIC').toLocaleString('vi-VN')}</small></div>
          <label className="mc-voice-toggle"><input aria-label="Giọng MC" name="mcVoiceEnabled" type="checkbox" checked={mcVoiceEnabled} onChange={(event) => setMcVoiceEnabled(event.target.checked)} /><span><b>Giọng MC</b><small>Bật mặc định cho phiên mới; có thể tắt trước khi tạo.</small></span></label>
          {mcVoiceEnabled && <label>Chờ giọng câu 1 tối đa (giây)<input aria-label="Thời gian chờ giọng câu 1" name="mcVoiceStartWaitSeconds" type="number" min="0" max="30" step="1" value={mcVoiceStartWaitSeconds} onChange={(event) => setMcVoiceStartWaitSeconds(Math.min(30, Math.max(0, Number(event.target.value) || 0)))} /><small>Đặt 0 để bỏ qua; phiên sẽ tự bắt đầu khi giọng sẵn sàng hoặc hết thời gian này.</small></label>}
          {createMode === 'TIKTOK' && <>
            <label>TikTok username<input name="tiktokUsername" required value={tiktokUsername} onChange={(event) => setTikTokUsername(event.target.value)} placeholder="@ten_tai_khoan hoặc URL TikTok LIVE" /></label>
            <div className="tiktok-warning" role="note">Kết nối TikTok dùng thư viện cộng đồng, KHÔNG CHÍNH THỨC — có thể ngừng hoạt động bất kỳ lúc nào. Chỉ đọc bình luận, không đăng nhập, không gửi tin.</div>
            <div className="approved-question-gate" role="status">{questionCountLoading ? 'Đang kiểm tra số câu đã duyệt…' : approvedCountForCreation === null ? 'Chưa tải được số câu đã duyệt.' : `Đã duyệt ${approvedCountForCreation} / cần ${questionsPerRound} cho một vòng.`}<button type="button" onClick={() => setPage('questions')}>Mở Duyệt câu hỏi</button></div>
          </>}
          <label>Seed (tuỳ chọn)<input name="seed" type="number" placeholder="Để trống để tự tạo" /></label>
          {createMode === 'MOCK' && <div className="demo-enabled">✓ Cho phép câu hỏi DEMO · nguồn MOCK</div>}
          <button className="primary-button" disabled={busy || (createMode === 'TIKTOK' && (questionCountLoading || approvedCountForCreation === null || !canCreateTikTokSession(approvedCountForCreation, questionsPerRound)))}>{busy ? 'Đang tạo…' : 'Tạo phiên và mở Live Control'}</button>
        </form>}
        {error && <div className="alert alert-error" role="alert">{error}</div>}
      </div>
      <div className="entry-note"><div className="entry-orbit" /><span>01 / LOCAL CONTROL</span><strong>Điều hành<br />trận đấu</strong><p>Trạng thái, người chơi, điểm số và kết nối trong cùng một màn hình.</p></div>
    </section>}

    {pendingDanger && <div className="modal-backdrop" role="presentation"><form className="danger-modal" role="dialog" aria-modal="true" aria-labelledby="danger-title" onSubmit={confirmDanger}>
      <span className="danger-icon">!</span><h2 id="danger-title">Xác nhận: {pendingDanger.action.label}</h2><p>Hành động này cần ghi lý do vào nhật ký vận hành.</p>
      <label>Lý do <textarea autoFocus required minLength={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Nhập ít nhất 3 ký tự" /></label>
      <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setPendingDanger(null)}>Huỷ</button><button type="submit" className="danger-button" disabled={reason.trim().length < 3 || busy}>Xác nhận</button></div>
    </form></div>}
  </main>;
}

function ConnectionChecksPage({ client, token }: { client: DashboardClient; token: string }) {
  const [data, setData] = useState<SystemChecksResponse | null>(null);
  const [selfTest, setSelfTest] = useState<SelfTestResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setData(await client.getSystemChecks(token));
      setError('');
    } catch (cause) {
      setData(null);
      setError(errorText(cause));
    } finally {
      setLoading(false);
    }
  }, [client, token]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  async function runSelfTest() {
    setRunning(true);
    setError('');
    try {
      setSelfTest(await client.runSystemSelfTest(token));
      await refresh();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setRunning(false);
    }
  }

  return <section className="page-content checks-page" data-testid="connection-checks-page">
    <div className="page-heading"><div><span className="eyebrow">V3.1 · SYSTEM CHECK</span><h2>Kiểm tra kết nối</h2><p>Chín bước theo trạng thái trả về từ server. Các bước chưa kiểm tra giữ nhãn NOT_TESTED.</p></div>
      <div className="page-actions"><button className="secondary-button" type="button" disabled={loading} onClick={() => void refresh()}>Làm mới</button><button className="primary-button" type="button" disabled={running} onClick={() => void runSelfTest()}>{running ? 'Đang tự kiểm…' : 'Chạy tự kiểm'}</button></div>
    </div>
    {error && <div className="alert alert-error" role="alert">{error}</div>}
    {selfTest && <div className={`selftest-result ${selfTest.ok ? 'tone-pass' : 'tone-fail'}`} role="status"><b>{selfTest.ok ? 'Tự kiểm hoàn tất' : 'Tự kiểm chưa đạt'}</b><span>{selfTest.detail} · {selfTest.durationMs} ms</span></div>}
    {loading && !data ? <p className="checks-placeholder">Đang tải trạng thái kiểm tra…</p> : data ? <div className="check-list">
      {data.checks.map((check, index) => <article className="check-card" data-testid={`system-check-${check.id}`} key={check.id}>
        <span className="check-index">{String(index + 1).padStart(2, '0')}</span>
        <div className="check-copy"><b>{check.label}</b><p>{check.detail}</p></div>
        <span className={`check-status tone-${checkStatusTone(check.status)}`}>{check.status}</span>
      </article>)}
    </div> : <p className="checks-placeholder">Chưa có dữ liệu kiểm tra.</p>}
  </section>;
}

function ObsGuidePage({ client, token, overlayClients, overlayUrl, programOverlayUrl, desktopInfo }: { client: DashboardClient; token: string; overlayClients: number; overlayUrl: string; programOverlayUrl: string; desktopInfo: StormArenaInfo | null }) {
  const [copyMessage, setCopyMessage] = useState('');
  const [programAudio, setProgramAudio] = useState<{ audioState: 'disabled' | 'running' | 'suspended' | 'unavailable' | null; updatedAtMs: number } | null>(null);
  const [audioRequestFailed, setAudioRequestFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: number | undefined;
    const refreshAudioState = async () => {
      try {
        const checks = await client.getSystemChecks(token);
        if (active) {
          setProgramAudio({ audioState: checks.overlay.audioState ?? null, updatedAtMs: Date.now() });
          setAudioRequestFailed(false);
        }
      } catch {
        if (active) {
          setProgramAudio(null);
          setAudioRequestFailed(true);
        }
      }
      if (active) timer = window.setTimeout(() => void refreshAudioState(), 5_000);
    };
    void refreshAudioState();
    return () => {
      active = false;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [client, token]);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(programOverlayUrl);
      setCopyMessage('Đã sao chép URL nguồn LIVE.');
    } catch {
      setCopyMessage('Không thể sao chép tự động. Hãy chọn và sao chép URL.');
    }
  }

  return <div className="page-content obs-page" data-testid="obs-guide-page">
    <section className="panel overlay-url-panel">
      <div className="page-heading"><div><span className="eyebrow">V3.1 · PHÁT HÌNH</span><h2>Phát lên OBS / TikTok LIVE Studio</h2><p>Overlay chạy riêng để giữ hình ảnh trò chơi và trạng thái kết nối.</p></div></div>
      <div className="overlay-url-row"><label>Overlay URL · nguồn LIVE<code>{programOverlayUrl}</code></label><button className="secondary-button" type="button" onClick={() => void copyUrl()}>Copy URL nguồn LIVE</button><a className="primary-button preview-link" href={overlayUrl} target="_blank" rel="noreferrer">Xem trước ↗</a></div>
      {copyMessage && <p className="copy-message" role="status">{copyMessage}</p>}
      <div className={`program-audio-status ${programAudio?.audioState === 'suspended' || programAudio?.audioState === 'unavailable' ? 'is-warning' : ''}`} role="status" data-testid="program-audio-status" data-audio-state={programAudio?.audioState ?? 'waiting'}>
        {!programAudio ? audioRequestFailed ? 'Không đọc được trạng thái âm thanh từ server; sẽ thử lại.' : 'Đang đọc trạng thái âm thanh từ server…' : programAudio.audioState === null ? 'Đang chờ trạng thái âm thanh từ nguồn program…' : programAudio.audioState === 'suspended' ? 'Âm thanh nguồn phát đang bị trình duyệt chặn. Kiểm tra quyền tự phát trong phần mềm phát.' : programAudio.audioState === 'unavailable' ? 'Phần mềm phát không cung cấp Web Audio; âm thanh hiệu ứng có thể không phát.' : programAudio.audioState === 'disabled' ? 'Âm thanh hiệu ứng đang tắt trong cấu hình.' : `Âm thanh nguồn phát sẵn sàng · ${new Date(programAudio.updatedAtMs).toLocaleTimeString('vi-VN')}`}
      </div>
      {desktopInfo && <div className="desktop-app-info" data-testid="desktop-app-info">
        <span>Phiên bản ứng dụng <b>{desktopInfo.version}</b></span>
        <span>Thư mục dữ liệu <code>{desktopInfo.dataDir}</code></span>
        <button className="secondary-button" type="button" disabled title="Chức năng mở thư mục sẽ được bổ sung sau.">Mở thư mục dữ liệu</button>
      </div>}
      <div className="overlay-client-count"><b>{overlayClients}</b><span>overlay đang kết nối</span><small>Chỉ cho biết overlay đang mở, không xác nhận phần mềm phát đang lên sóng.</small></div>
    </section>
    <section className="panel obs-steps">
      <span className="eyebrow">HƯỚNG DẪN CÀI ĐẶT</span><h2>Thêm nguồn hình</h2>
      <article><span>01</span><div><b>OBS Browser Source</b><p>Trong Sources chọn + → Browser. Dán URL nguồn LIVE ở trên và đặt kích thước <b>1080 × 1920</b>.</p><p>Nếu cần giữ kết nối khi source bị ẩn, bỏ chọn “Shutdown source when not visible”.</p></div></article>
      <article><span>02</span><div><b>Window Capture dự phòng</b><p>Nếu Browser Source gặp trục trặc, dùng Window Capture để lấy cửa sổ overlay; giữ canvas ở tỉ lệ dọc 1080 × 1920.</p></div></article>
      <article><span>03</span><div><b>TikTok LIVE Studio</b><p>Có thể thử thêm nguồn trình duyệt hoặc nguồn cửa sổ. Khả năng hỗ trợ và thao tác cần kiểm tra trên máy thật.</p></div></article>
    </section>
  </div>;
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="metric"><span>{label}</span><b>{value}</b></div>;
}

function errorText(cause: unknown) {
  if (cause instanceof ApiError) return commandErrorMessage(cause.status, cause.message);
  if (cause instanceof Error) return cause.message;
  return 'Có lỗi không xác định.';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function socketLabel(status: SocketStatus) {
  return status === 'connected' ? 'Đã kết nối' : status === 'reconnecting' ? 'Đang kết nối lại' : status === 'connecting' ? 'Đang kết nối' : 'Đã ngắt';
}

function preflightStatusName(status: PreflightResponse['checks'][number]['status']) {
  return status === 'PASS' ? 'Đạt' : status === 'FAIL' ? 'Cần xử lý' : 'Cảnh báo';
}

function stateName(state: string) {
  const names: Record<string, string> = { IDLE: 'Chưa bắt đầu', LOBBY: 'Phòng chờ', PREPARE: 'Chuẩn bị', ACCEPTING: 'Đang nhận đáp án', REVEAL: 'Công bố đáp án', LEADERBOARD: 'Bảng xếp hạng', ROUND_END: 'Kết thúc vòng', VICTORY: 'Vinh danh', INTERMISSION: 'Nghỉ giữa vòng', PAUSED: 'Tạm dừng', CONNECTION_INTERRUPTED: 'Mất kết nối', ERROR: 'Lỗi kỹ thuật' };
  return names[state] ?? state;
}

function sceneName(state: string, scene: string) {
  if (state === 'LEADERBOARD' && scene === 'REVEAL') return 'BXH NGẮN · 4 GIÂY';
  if (state === 'LEADERBOARD' && scene === 'INTERIM_TOP10') return 'BXH LỚN · MỐC CÂU';
  return scene;
}

function leaderboardLabel(state: string, scene: string, kind?: string) {
  if (state === 'LEADERBOARD' && scene === 'REVEAL') return 'LEADERBOARD NGẮN · SAU CÂU';
  if (scene === 'INTERIM_TOP10' || kind === 'FULL') return 'BXH ĐẦY ĐỦ · TOP 10';
  if (kind === 'COMPACT') return 'BXH GỌN · TOP 10';
  return 'BẢNG ĐIỂM';
}

function connectionName(status: string) {
  return status === 'CONNECTED' ? 'Đã kết nối' : status === 'BLOCKED' ? 'Bị chặn' : status;
}

function rejectName(reason: string) {
  const names: Record<string, string> = { INVALID_EVENT: 'Sự kiện không hợp lệ', NOT_AN_ANSWER: 'Không phải đáp án', NOT_ACCEPTING: 'Chưa nhận đáp án', EARLY: 'Gửi quá sớm', LATE: 'Hết thời gian', DUPLICATE_EVENT: 'Sự kiện trùng', DUPLICATE_ANSWER: 'Đáp án trùng', STALE_SOURCE_TIMESTAMP: 'Thời điểm sự kiện cũ' };
  return names[reason] ?? reason;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);
