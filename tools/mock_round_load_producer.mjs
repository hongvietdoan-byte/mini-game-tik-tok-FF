import { performance } from 'node:perf_hooks';

const BATCH_SIZE = 200;
const POST_CONCURRENCY = 4;
const BURST_LIMIT_MS = 1_000;
const POLL_MS = 250;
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

async function waitForIngestBatch({ base, token, sessionId, batchId }) {
  const deadline = Date.now() + 600_000;
  const path = `/api/sessions/${encodeURIComponent(sessionId)}/bench/ingest/${encodeURIComponent(batchId)}`;
  while (Date.now() < deadline) {
    const status = await request(base, token, path);
    if (status?.done === true) {
      if (status.error) throw new Error(`Ingest batch ${batchId} thất bại: ${status.error}`);
      return status;
    }
    await wait(20);
  }
  throw new Error(`Ingest batch ${batchId} chưa xong sau 600000 ms.`);
}

function summarizeSamples(samples) {
  const sorted = [...samples].sort((left, right) => left - right);
  const percentile = (ratio) => sorted[Math.max(0, Math.ceil(sorted.length * ratio) - 1)] ?? 0;
  const round = (value) => Number(value.toFixed(2));
  return {
    count: sorted.length,
    p50: round(percentile(0.5)),
    p99: round(percentile(0.99)),
    max: round(sorted.at(-1) ?? 0),
  };
}

function prepareBatches({ players, playerOffset, textForPlayer, eventPrefix }) {
  const batches = [];
  for (let firstPlayer = 0; firstPlayer < players; firstPlayer += BATCH_SIZE) {
    const end = Math.min(players, firstPlayer + BATCH_SIZE);
    batches.push(Array.from({ length: end - firstPlayer }, (_, offset) => {
      const player = playerOffset + firstPlayer + offset;
      const userId = `bench-${String(player + 1).padStart(5, '0')}`;
      return {
        userId,
        displayName: `Khán giả ${player + 1}`,
        text: textForPlayer(player),
        eventId: `${eventPrefix}-${userId}`,
      };
    }));
  }
  return batches;
}

async function sendPreparedBatches({ base, token, sessionId, batches, onSent, onResult }) {
  const startedAt = performance.now();
  if (stopRequested) return { dispatchMs: 0, responseMs: 0 };
  const replies = new Array(batches.length);
  let next = 0;
  async function lane() {
    while (next < batches.length && !stopRequested) {
      const batch = next++;
      const comments = batches[batch];
      onSent(comments.length);
      const result = await request(base, token, `/api/sessions/${encodeURIComponent(sessionId)}/comments/batch`, {
        method: 'POST',
        body: JSON.stringify(comments),
      });
      if (!result || result.ok !== true || typeof result.batchId !== 'string')
        throw new Error(`Server không nhận được batch ${batch + 1}.`);
      if (result.received !== comments.length)
        throw new Error(`Batch ${batch + 1}: server xếp hàng ${result.received}/${comments.length}.`);
      replies[batch] = waitForIngestBatch({ base, token, sessionId, batchId: result.batchId }).then((done) => {
        if (!done || done.received !== comments.length)
          throw new Error(`Batch ${batch + 1}: ingest xong ${done?.received ?? 0}/${comments.length}.`);
        onResult(done, comments.length);
      });
    }
  }
  await Promise.all(Array.from({ length: Math.min(POST_CONCURRENCY, batches.length) }, lane));
  const dispatchMs = Number((performance.now() - startedAt).toFixed(1));
  await Promise.all(replies.filter(Boolean));
  const responseMs = Number((performance.now() - startedAt).toFixed(1));
  return { dispatchMs, responseMs };
}

async function run(options) {
  const { base, token, sessionId, players, playerOffset = 0, producerId = 'p1', totalPlayers = players } = options;
  const cinemaPollValidPercent = Number(process.env.QUIZ_BENCH_CINEMA_POLL_VALID_PERCENT ?? 0);
  const validPollVoters = Math.floor(totalPlayers * cinemaPollValidPercent / 100);
  if (typeof base !== 'string' || !base.startsWith('http://127.0.0.1:')) throw new Error('Base URL không phải localhost của benchmark.');
  if (typeof token !== 'string' || !token || typeof sessionId !== 'string' || !sessionId) throw new Error('Thiếu cấu hình phát tải.');
  if (!Number.isInteger(players) || players < 1 || players > 20_000) throw new Error('Số người chơi ngoài giới hạn 1–20000.');
  if (!Number.isInteger(playerOffset) || playerOffset < 0 || !Number.isInteger(totalPlayers)
    || totalPlayers < players || playerOffset + players > totalPlayers || typeof producerId !== 'string' || !producerId)
    throw new Error('Dải player producer không hợp lệ.');

  const totals = {
    lobbySent: 0, lobbyReceived: 0, lobbyJoined: 0,
    answerSent: 0, answerReceived: 0, answerAccepted: 0,
    answerRejectedByCode: {},
    questions: 0,
    maxDispatchMs: 0,
    slowDispatchPhases: [],
    mockQueueWaitMsSamples: [],
  };
  function recordMockQueueWait(result) {
    for (const raw of result.mockQueueWaitMsSamples ?? []) {
      const value = Number(raw);
      if (Number.isFinite(value) && value >= 0) totals.mockQueueWaitMsSamples.push(value);
    }
  }
  function recordDispatch(phase, dispatchMs) {
    totals.maxDispatchMs = Math.max(totals.maxDispatchMs, dispatchMs);
    if (dispatchMs > BURST_LIMIT_MS) totals.slowDispatchPhases.push(`${phase}:${dispatchMs}ms`);
  }
  const seenQuestions = new Set();
  let preparedQuestion = null;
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
        const batches = prepareBatches({
          players, playerOffset,
          textForPlayer: () => 'Free Fire',
          eventPrefix: 'bench-lobby',
        });
        const { dispatchMs, responseMs } = await sendPreparedBatches({
          base, token, sessionId, batches,
          onSent: (count) => { totals.lobbySent += count; },
          onResult: (result) => {
            recordMockQueueWait(result);
            totals.lobbyReceived += Number(result.received) || 0;
            totals.lobbyJoined += Number(result.audienceAdded) || 0;
          },
        });
        recordDispatch('LOBBY', dispatchMs);
        const lobbyResult = {
          type: 'lobby_complete', producerId,
          sent: totals.lobbySent - sentBefore,
          received: totals.lobbyReceived - receivedBefore,
          joined: totals.lobbyJoined - joinedBefore,
          dispatchMs,
          responseMs,
        };
        console.log(`LOAD_LOBBY producer=${producerId} sent=${lobbyResult.sent} received=${lobbyResult.received} joined=${lobbyResult.joined} dispatchMs=${dispatchMs} responseMs=${responseMs}`);
        if (lobbyResult.sent !== players || lobbyResult.received !== players || lobbyResult.joined !== players)
          throw new Error(`Producer ${producerId}: tải sảnh gửi/nhận/tham gia không khớp: ${JSON.stringify(lobbyResult)}.`);
        if (cinemaPollValidPercent > 0) {
          let pollSent = 0;
          let pollReceived = 0;
          const pollBatches = prepareBatches({
            players, playerOffset,
            textForPlayer: (player) => player < validPollVoters ? 'POLL A' : 'khong chon',
            eventPrefix: 'bench-cinema-poll',
          });
          const pollDispatch = await sendPreparedBatches({
            base, token, sessionId, batches: pollBatches,
            onSent: (count) => { pollSent += count; },
            onResult: (result) => {
              recordMockQueueWait(result);
              pollReceived += Number(result.received) || 0;
            },
          });
          recordDispatch('CINEMA_POLL', pollDispatch.dispatchMs);
          if (pollSent !== players || pollReceived !== players)
            throw new Error(`Producer ${producerId}: poll gửi/nhận không khớp: ${JSON.stringify({ pollSent, pollReceived })}.`);
          const validExpectedForRange = Math.max(0, Math.min(playerOffset + players, validPollVoters) - playerOffset);
          console.log(`LOAD_CINEMA_POLL producer=${producerId} sent=${pollSent} received=${pollReceived} validExpected=${validExpectedForRange} dispatchMs=${pollDispatch.dispatchMs}`);
        }
        process.send?.(lobbyResult);
      }
      const readingQuestion = snapshot.public?.state === 'READING' ? snapshot.current : null;
      if (readingQuestion && !seenQuestions.has(readingQuestion.questionInstanceId)
        && preparedQuestion?.questionInstanceId !== readingQuestion.questionInstanceId) {
        preparedQuestion = {
          questionInstanceId: readingQuestion.questionInstanceId,
          batches: prepareBatches({
            players, playerOffset,
            textForPlayer: () => readingQuestion.correctOptionId,
            eventPrefix: `bench-${readingQuestion.questionInstanceId}`,
          }),
        };
        console.log(`LOAD_PREPARED producer=${producerId} question=${readingQuestion.questionInstanceId} state=READING rows=${players} batches=${preparedQuestion.batches.length}`);
      }
      const acceptingQuestion = snapshot.public?.state === 'ACCEPTING' ? snapshot.current : null;
      if (acceptingQuestion && !seenQuestions.has(acceptingQuestion.questionInstanceId)) {
        if (preparedQuestion?.questionInstanceId !== acceptingQuestion.questionInstanceId)
          throw new Error(`Producer ${producerId}: chưa chuẩn bị payload khi câu ${acceptingQuestion.questionInstanceId} mở nhận đáp án.`);
        const question = acceptingQuestion;
        seenQuestions.add(question.questionInstanceId);
        totals.questions += 1;
        const sentBefore = totals.answerSent;
        const receivedBefore = totals.answerReceived;
        const acceptedBefore = totals.answerAccepted;
        const rejectedByCode = {};
        const { dispatchMs, responseMs } = await sendPreparedBatches({
          base, token, sessionId, batches: preparedQuestion.batches,
          onSent: (count) => { totals.answerSent += count; },
          onResult: (result) => {
            recordMockQueueWait(result);
            totals.answerReceived += Number(result.received) || 0;
            totals.answerAccepted += Number(result.accepted) || 0;
            for (const [code, rawCount] of Object.entries(result.rejectedByCode ?? {})) {
              const count = Number(rawCount) || 0;
              if (count <= 0) continue;
              rejectedByCode[code] = (rejectedByCode[code] ?? 0) + count;
              totals.answerRejectedByCode[code] = (totals.answerRejectedByCode[code] ?? 0) + count;
            }
          },
        });
        recordDispatch(`QUESTION:${totals.questions}`, dispatchMs);
        const questionSent = totals.answerSent - sentBefore;
        const questionAccepted = totals.answerAccepted - acceptedBefore;
        const questionRejected = Object.values(rejectedByCode).reduce((sum, count) => sum + count, 0);
        console.log(`LOAD_QUESTION producer=${producerId} question=${question.questionInstanceId} sent=${questionSent} received=${totals.answerReceived - receivedBefore} accepted=${questionAccepted} missing=${questionSent - questionAccepted} rejected=${questionRejected} rejectedByCode=${JSON.stringify(rejectedByCode)} dispatchMs=${dispatchMs} responseMs=${responseMs}`);
        preparedQuestion = null;
      } else {
        await wait(POLL_MS);
      }
    }
    const answerRejectedCount = Object.values(totals.answerRejectedByCode)
      .reduce((sum, count) => sum + Number(count || 0), 0);
    const answerMissing = totals.answerSent - totals.answerAccepted;
    console.log(`LOAD_TOTAL producer=${producerId} questions=${totals.questions} lobbySent=${totals.lobbySent} lobbyReceived=${totals.lobbyReceived} lobbyJoined=${totals.lobbyJoined} answerSent=${totals.answerSent} answerReceived=${totals.answerReceived} answerAccepted=${totals.answerAccepted} answerMissing=${answerMissing} answerRejectedCount=${answerRejectedCount} answerRejectedByCode=${JSON.stringify(totals.answerRejectedByCode)}`);
    const mockQueueWaitMs = summarizeSamples(totals.mockQueueWaitMsSamples);
    console.log(`LOAD_PRODUCER_MOCK_QUEUE_WAIT producer=${producerId} ${JSON.stringify(mockQueueWaitMs)}`);
    if (!lobbySent || totals.lobbySent !== players || totals.lobbyReceived !== players || totals.lobbyJoined !== players
      || totals.questions === 0 || totals.answerSent !== players * totals.questions
      || totals.answerReceived !== totals.answerSent || totals.answerAccepted !== totals.answerSent
      || answerMissing !== answerRejectedCount)
      throw new Error(`Producer ${producerId}: tổng phát tải không khớp: ${JSON.stringify(totals)}.`);
    console.log(`LOAD_PRODUCER_DISPATCH producer=${producerId} maxMs=${totals.maxDispatchMs} limitMs=${BURST_LIMIT_MS} slowPhases=${totals.slowDispatchPhases.length ? totals.slowDispatchPhases.join(',') : 'none'}`);
    process.send?.({ type: 'producer_complete', producerId, ...totals, mockQueueWaitMs, totalPlayers });
  } finally {
    if (process.connected) process.disconnect();
  }
}
