import { useEffect, useRef, useState } from 'react';
import { CinemaStatePushPayloadSchema, type AudienceView, type CinemaStatePushPayload, type McState, type PublicSnapshot, type WsMessage } from '@quiz/contracts';
import { selectNewestSnapshot, shouldAcceptSnapshotSeq } from '../overlayLogic';
import { makeMockSnapshot } from '../mock/snapshots';
import type { OverlayRole } from '../overlayRole';
import type { AudioEngineState } from '../audio/audio-engine';

export type SnapshotConnection = 'connecting' | 'connected' | 'reconnecting';

export function shouldAcceptCinemaRevision(currentRevision: number, incomingRevision: number): boolean {
  return Number.isSafeInteger(incomingRevision) && incomingRevision >= currentRevision;
}

export function applySnapshot(
  current: PublicSnapshot | null,
  currentSeq: number | null,
  awaitingFreshSnapshot: boolean,
  message: WsMessage<'STATE_SNAPSHOT'>,
): { snapshot: PublicSnapshot | null; seq: number | null } {
  const sessionChanged = current !== null && message.sessionId !== current.sessionId;
  const resetSequence = awaitingFreshSnapshot || sessionChanged;
  if (!shouldAcceptSnapshotSeq(currentSeq, message.seq, resetSequence))
    return { snapshot: current, seq: currentSeq };

  return {
    snapshot: selectNewestSnapshot(current, message.payload, resetSequence),
    seq: message.seq,
  };
}

export function applyAnswerCounts(
  current: PublicSnapshot | null,
  currentSeq: number | null,
  awaitingFreshSnapshot: boolean,
  message: WsMessage<'ANSWER_COUNTS'>,
): { snapshot: PublicSnapshot | null; seq: number | null } {
  if (awaitingFreshSnapshot || !current || !shouldAcceptSnapshotSeq(currentSeq, message.seq))
    return { snapshot: current, seq: currentSeq };

  if (message.sessionId !== current.sessionId) return { snapshot: current, seq: currentSeq };

  // Nhận seq mới ngay cả khi qid đã cũ để frame snapshot đến trễ hơn không thể ghi lùi dữ liệu.
  const seq = message.seq;
  if (
    current.state !== 'ACCEPTING' ||
    current.stateVersion !== message.stateVersion ||
    current.question?.questionInstanceId !== message.payload.questionInstanceId
  ) return { snapshot: current, seq };

  // ANSWER_COUNTS chỉ mang tổng số người trả lời; phân bố A/B/C/D vẫn lấy từ snapshot REVEAL.
  return {
    snapshot: {
      ...current,
      answerCount: message.payload.answerCount,
      participantCount: message.payload.participantCount,
    },
    seq,
  };
}

export function applyAudienceUpdated(
  current: PublicSnapshot | null,
  currentSeq: number | null,
  awaitingFreshSnapshot: boolean,
  message: WsMessage<'AUDIENCE_UPDATED'>,
): { snapshot: PublicSnapshot | null; seq: number | null } {
  if (awaitingFreshSnapshot || !current || !shouldAcceptSnapshotSeq(currentSeq, message.seq))
    return { snapshot: current, seq: currentSeq };

  if (message.sessionId !== current.sessionId) return { snapshot: current, seq: currentSeq };

  // Consume every newer same-session frame, even if its state is stale. This prevents a
  // delayed snapshot from overwriting a later frame after the audience update was seen.
  const seq = message.seq;
  if (message.stateVersion !== current.stateVersion ||
      (current.audience && message.payload.rotationId < current.audience.rotationId))
    return { snapshot: current, seq };

  return {
    snapshot: { ...current, audience: message.payload },
    seq,
  };
}

function isAudienceView(value: unknown): value is AudienceView {
  if (!value || typeof value !== 'object') return false;
  const audience = value as Partial<AudienceView>;
  const validOccupant = (occupant: unknown) => {
    if (occupant === null) return true;
    if (!occupant || typeof occupant !== 'object') return false;
    const entry = occupant as NonNullable<AudienceView['seats'][number]['occupant']>;
    return typeof entry.safeDisplayName === 'string' && typeof entry.characterId === 'string' &&
      typeof entry.pinned === 'boolean' &&
      (entry.result === null || entry.result === 'correct' || entry.result === 'wrong' || entry.result === 'none');
  };
  const validSeat = (seat: unknown) => {
    if (!seat || typeof seat !== 'object') return false;
    const entry = seat as AudienceView['seats'][number];
    return typeof entry.slotId === 'string' && Number.isSafeInteger(entry.rowIndex) &&
      Number.isSafeInteger(entry.seatIndex) && Number.isFinite(entry.x) && Number.isFinite(entry.y) &&
      Number.isFinite(entry.scale) && Number.isFinite(entry.depth) && validOccupant(entry.occupant);
  };
  return Number.isSafeInteger(audience.rotationId) && (audience.rotationId ?? -1) >= 0 &&
    Number.isSafeInteger(audience.queued) && (audience.queued ?? -1) >= 0 &&
    Number.isSafeInteger(audience.total) && (audience.total ?? -1) >= 0 &&
    Array.isArray(audience.seats) && audience.seats.every(validSeat);
}

export function useSnapshot(mockScene: string | null, overlayRole: OverlayRole, audioState: AudioEngineState, mockMcState?: McState, mockCinemaEnabled = false) {
  const [snapshot, setSnapshot] = useState<PublicSnapshot | null>(null);
  const [connection, setConnection] = useState<SnapshotConnection>('connecting');
  const [appState, setAppState] = useState<WsMessage<'app-state'>['payload'] | null>(null);
  const [serverTimeMs, setServerTimeMs] = useState(Date.now());
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [cinemaState, setCinemaState] = useState<CinemaStatePushPayload | null>(null);
  const latest = useRef<PublicSnapshot | null>(null);
  const latestSeq = useRef<number | null>(null);
  const latestCinemaRevision = useRef(-1);
  const activeSocket = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (mockScene) {
      const referenceMock = mockScene.endsWith('-ref');
      const transitioningThrone = mockScene === 'throne-change';
      const mock = makeMockSnapshot(transitioningThrone ? 'throne-held' : referenceMock ? mockScene.slice(0, -4) : mockScene, mockMcState);
      const mockWithFeatures = mock ? {
        ...mock,
        ...(mockCinemaEnabled ? { timer: null } : {}),
        features: { ...(mock.features ?? {}), cinema: mockCinemaEnabled },
      } : null;
      const referenceSnapshot = referenceMock && mockWithFeatures?.timer
        ? { ...mockWithFeatures, timer: { ...mockWithFeatures.timer, remainingMs: 12_000, running: false } }
        : mockWithFeatures;
      activeSocket.current = null;
      latestCinemaRevision.current = -1;
      setCinemaState(null);
      setAppState({ appMode: mockCinemaEnabled ? 'CINEMA' : 'QUIZ', modeEpoch: 0, features: { cinema: mockCinemaEnabled, liveConnected: false } });
      latest.current = referenceSnapshot;
      latestSeq.current = null;
      setSnapshot(referenceSnapshot);
      setServerTimeMs(Date.now());
      setClockOffsetMs(0);
      setConnection('connected');
      if (transitioningThrone) {
        const timer = window.setTimeout(() => {
          const nextMock = makeMockSnapshot('throne-change', mockMcState);
          const next = nextMock ? { ...nextMock, features: { ...(nextMock.features ?? {}), cinema: mockCinemaEnabled } } : null;
          latest.current = next;
          setSnapshot(next);
        }, 900);
        return () => window.clearTimeout(timer);
      }
      return;
    }
    let socket: WebSocket | null = null;
    let retryTimer = 0;
    let delay = 500;
    let closed = false;

    const connect = () => {
      if (closed) return;
      const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const currentSocket = new WebSocket(`${scheme}//${location.host}/ws`);
      let awaitingFreshSnapshot = true;
      socket = currentSocket;
      activeSocket.current = currentSocket;
      currentSocket.onopen = () => {
        if (socket !== currentSocket) return;
        latestCinemaRevision.current = -1;
        setConnection(delay > 500 ? 'reconnecting' : 'connected');
        currentSocket.send(JSON.stringify({ type: 'HELLO', role: 'overlay', lastStateVersion: latest.current?.stateVersion }));
      };
      currentSocket.onmessage = (event) => {
        try {
          const message = JSON.parse(String(event.data)) as WsMessage;
          if (socket !== currentSocket || !Number.isSafeInteger(message.seq)) return;

          if (message.type === 'app-state') {
            const payload = message.payload;
            if (payload && (payload.appMode === 'QUIZ' || payload.appMode === 'CINEMA') &&
              Number.isSafeInteger(payload.modeEpoch) && typeof payload.features?.cinema === 'boolean' &&
              typeof payload.features.liveConnected === 'boolean') setAppState(payload);
            return;
          }

          if (message.type === 'CINEMA_STATE') {
            const parsed = CinemaStatePushPayloadSchema.safeParse(message.payload);
            if (!parsed.success || !shouldAcceptCinemaRevision(latestCinemaRevision.current, parsed.data.revision)) return;
            latestCinemaRevision.current = parsed.data.revision;
            setCinemaState(parsed.data);
            return;
          }

          if (message.type === 'ANSWER_COUNTS') {
            const payload = message.payload;
            if (
              typeof message.sessionId !== 'string' ||
              !Number.isSafeInteger(message.stateVersion) ||
              typeof payload?.questionInstanceId !== 'string' ||
              !Number.isSafeInteger(payload.answerCount) || payload.answerCount < 0 ||
              !Number.isSafeInteger(payload.participantCount) || payload.participantCount < 0
            ) return;
            const next = applyAnswerCounts(latest.current, latestSeq.current, awaitingFreshSnapshot, message);
            if (next.seq !== latestSeq.current) latestSeq.current = next.seq;
            if (next.snapshot !== latest.current && next.snapshot) {
              latest.current = next.snapshot;
              setSnapshot(next.snapshot);
            }
            return;
          }

          if (message.type === 'AUDIENCE_UPDATED') {
            if (
              typeof message.sessionId !== 'string' ||
              !Number.isSafeInteger(message.stateVersion) ||
              !isAudienceView(message.payload)
            ) return;
            const next = applyAudienceUpdated(latest.current, latestSeq.current, awaitingFreshSnapshot, message);
            if (next.seq !== latestSeq.current) latestSeq.current = next.seq;
            if (next.snapshot !== latest.current && next.snapshot) {
              latest.current = next.snapshot;
              setSnapshot(next.snapshot);
            }
            return;
          }

          if (message.type !== 'STATE_SNAPSHOT' || !message.payload || typeof message.seq !== 'number') return;
          const next = applySnapshot(latest.current, latestSeq.current, awaitingFreshSnapshot, message);
          if (next.snapshot === latest.current && next.seq === latestSeq.current) return;
          latestSeq.current = next.seq;
          awaitingFreshSnapshot = false;
          latest.current = next.snapshot;
          setSnapshot(next.snapshot);
          const serverTime = typeof message.serverTimeMs === 'number' ? message.serverTimeMs : Date.now();
          setServerTimeMs(serverTime);
          setClockOffsetMs(serverTime - Date.now());
          delay = 500;
          setConnection('connected');
        } catch {
          // Ignore malformed or unrelated WebSocket messages.
        }
      };
      currentSocket.onclose = () => {
        if (closed) return;
        if (socket !== currentSocket) return;
        activeSocket.current = null;
        setConnection('reconnecting');
        retryTimer = window.setTimeout(connect, delay);
        delay = Math.min(5_000, delay * 2);
      };
      currentSocket.onerror = () => currentSocket.close();
    };
    connect();
    return () => {
      closed = true;
      window.clearTimeout(retryTimer);
      if (activeSocket.current === socket) activeSocket.current = null;
      socket?.close();
    };
  }, [mockScene, mockMcState]);

  useEffect(() => {
    if (mockScene || !snapshot) return;
    const socket = activeSocket.current;
    if (socket?.readyState !== WebSocket.OPEN) return;
    socket.send(JSON.stringify({ type: 'ACK', stateVersion: snapshot.stateVersion, role: overlayRole, audioState }));
  }, [mockScene, snapshot, overlayRole, audioState]);

  return { snapshot, connection, serverTimeMs, clockOffsetMs, cinemaState, appState };
}
