import { performance } from 'node:perf_hooks';

const BATCH_SIZE = 1_000;
// Keep the batch comfortably inside the server's 1.5s ACCEPTING window while
// still exercising the required burst during the first two seconds.
const BURST_MS = 1_200;
const POLL_MS = 40;
const API_TIMEOUT_MS = 15_000;

let stopRequested = false;
let configured = false;

process.on('message', (message) => {
  if (!message || typeof message !== 'object') return;
  if (message.type === 'stop') stopRequested = true;
  if (message.type === 'configure' && !configured) {
    configured = true;
    void run(message).catch((error) => {
      console.error(`LOAD_PRODUCER_FAILED: ${error instanceof Error ? error.message : String(error)}`);
      process.exitCode = 1;
    });
  }
});

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

async function request(base, token, path, init = {}) {
  const response = await fetch(new URL(path, base), {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...init.headers,
    },
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload && typeof payload === 'object'
      ? [payload.code, payload.message].filter((value) => typeof value === 'string').join(': ')
      : '';
    throw new Error(`HTTP ${response.status}${detail ? ` — ${detail}` : ''}`);
  }
  return payload;
}

async function sendBatches({ base, token, sessionId, players, textForPlayer, eventPrefix, onSent, onResult }) {
  const startedAt = performance.now();
  const batchCount = Math.ceil(players / BATCH_SIZE);
  const replies = [];
  for (let batch = 0; batch < batchCount; batch += 1) {
    await wait(startedAt + (BURST_MS * batch) / batchCount - performance.now());
    if (stopRequested) break;
    const firstPlayer = batch * BATCH_SIZE;
    const end = Math.min(players, firstPlayer + BATCH_SIZE);
    const comments = Array.from({ length: end - firstPlayer }, (_, offset) => {
      const player = firstPlayer + offset;
      const userId = `bench-${String(player + 1).padStart(5, '0')}`;
      return {
        userId,
        displayName: `Khán giả ${player + 1}`,
        text: textForPlayer(player),
        eventId: `${eventPrefix}-${userId}`,
      };
    });
    onSent(comments.length);
    replies.push(request(base, token, `/api/sessions/${encodeURIComponent(sessionId)}/comments/batch`, {
      method: 'POST',
      body: JSON.stringify(comments),
    }).then((result) => {
      if (!result || result.ok !== true) throw new Error(`Server không nhận được batch ${batch + 1}.`);
      if (result.received !== comments.length)
        throw new Error(`Batch ${batch + 1}: server nhận ${result.received}/${comments.length}.`);
      onResult(result, comments.length);
    }));
  }
  await Promise.all(replies);
  const durationMs = Number((performance.now() - startedAt).toFixed(1));
  return { durationMs };
}

async function run(options) {
  const { base, token, sessionId, players } = options;
  if (typeof base !== 'string' || !base.startsWith('http://127.0.0.1:')) throw new Error('Base URL không phải localhost của benchmark.');
  if (typeof token !== 'string' || !token || typeof sessionId !== 'string' || !sessionId) throw new Error('Thiếu cấu hình phát tải.');
  if (!Number.isInteger(players) || players < 1 || players > 20_000) throw new Error('Số người chơi ngoài giới hạn 1–20000.');

  const totals = {
    lobbySent: 0, lobbyReceived: 0, lobbyJoined: 0,
    answerSent: 0, answerReceived: 0, answerAccepted: 0,
    questions: 0,
  };
  const seenQuestions = new Set();
  let lobbySent = false;
  try {
    while (!stopRequested) {
      const snapshot = await request(base, token, `/api/sessions/${encodeURIComponent(sessionId)}/state`);
      if (snapshot.sessionStatus !== 'OPEN' || snapshot.public?.state === 'VICTORY') break;
      if (snapshot.public?.state === 'LOBBY' && !lobbySent) {
        lobbySent = true;
        const sentBefore = totals.lobbySent;
        const receivedBefore = totals.lobbyReceived;
        const joinedBefore = totals.lobbyJoined;
        const { durationMs } = await sendBatches({
          base, token, sessionId, players,
          textForPlayer: () => 'Free Fire',
          eventPrefix: 'bench-lobby',
          onSent: (count) => { totals.lobbySent += count; },
          onResult: (result) => {
            totals.lobbyReceived += Number(result.received) || 0;
            totals.lobbyJoined += Number(result.audienceAdded) || 0;
          },
        });
        const afterLobby = await request(base, token, `/api/sessions/${encodeURIComponent(sessionId)}/state`);
        const audience = afterLobby.public?.audience;
        const occupied = audience?.seats?.filter((seat) => seat.occupant !== null).length ?? 0;
        const lobbyResult = {
          type: 'lobby_complete',
          sent: totals.lobbySent - sentBefore,
          received: totals.lobbyReceived - receivedBefore,
          joined: totals.lobbyJoined - joinedBefore,
          occupied,
          queued: audience?.queued ?? -1,
          total: audience?.total ?? -1,
          durationMs,
        };
        console.log(`LOAD_LOBBY sent=${lobbyResult.sent} received=${lobbyResult.received} joined=${lobbyResult.joined} seated=${lobbyResult.occupied} queued=${lobbyResult.queued} total=${lobbyResult.total} durationMs=${durationMs}`);
        process.send?.(lobbyResult);
        if (lobbyResult.sent !== players || lobbyResult.received !== players || lobbyResult.joined !== players
          || lobbyResult.occupied !== Math.min(30, players) || lobbyResult.queued !== Math.max(0, players - 30)
          || lobbyResult.total !== players)
          throw new Error(`Sảnh không khớp 30 ghế/hàng chờ: ${JSON.stringify(lobbyResult)}.`);
      }
      const question = snapshot.public?.state === 'ACCEPTING' ? snapshot.current : null;
      if (question && !seenQuestions.has(question.questionInstanceId)) {
        seenQuestions.add(question.questionInstanceId);
        totals.questions += 1;
        const sentBefore = totals.answerSent;
        const receivedBefore = totals.answerReceived;
        const acceptedBefore = totals.answerAccepted;
        const { durationMs } = await sendBatches({
          base, token, sessionId, players,
          textForPlayer: () => question.correctOptionId,
          eventPrefix: `bench-${question.questionInstanceId}`,
          onSent: (count) => { totals.answerSent += count; },
          onResult: (result) => {
            totals.answerReceived += Number(result.received) || 0;
            totals.answerAccepted += Number(result.accepted) || 0;
          },
        });
        console.log(`LOAD_QUESTION question=${question.questionInstanceId} sent=${totals.answerSent - sentBefore} received=${totals.answerReceived - receivedBefore} accepted=${totals.answerAccepted - acceptedBefore} durationMs=${durationMs}`);
      } else {
        await wait(POLL_MS);
      }
    }
    console.log(`LOAD_TOTAL questions=${totals.questions} lobbySent=${totals.lobbySent} lobbyReceived=${totals.lobbyReceived} lobbyJoined=${totals.lobbyJoined} answerSent=${totals.answerSent} answerReceived=${totals.answerReceived} answerAccepted=${totals.answerAccepted}`);
    if (!lobbySent || totals.lobbySent !== players || totals.lobbyReceived !== players || totals.lobbyJoined !== players
      || totals.questions === 0 || totals.answerSent !== players * totals.questions
      || totals.answerReceived !== totals.answerSent || totals.answerAccepted !== totals.answerSent)
      throw new Error(`Tổng phát tải không khớp: ${JSON.stringify(totals)}.`);
  } finally {
    if (process.connected) process.disconnect();
  }
}
