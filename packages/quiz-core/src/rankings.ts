import type { RankedEntry, StageDefinition } from '@quiz/contracts';

export type Top3RankingResult = {
  entries: RankedEntry[];
  totalQualified: number;
  /** Số người bị ẩn vì đồng hạng với dòng cuối trong ba dòng hiển thị. */
  tiedOverflowCount: number;
};

export type QuestionRankingAnswer = {
  answerId: number;
  questionInstanceId: string;
  playerId: string;
  optionId: string;
  receivedAtMs: number;
  safeDisplayName: string;
};
export type UniqueQuestionRankingAnswer = {
  answerId: number;
  questionInstanceId: string;
  playerId: string;
  optionId?: string;
  option?: string;
  receivedAtMs: number;
  safeDisplayName?: string;
  displayName?: string;
};

/**
 * Xếp Top 3 trả lời đúng nhanh nhất của một câu đã chốt.
 * DB lưu đúng một answer mỗi người/câu; việc chọn answerId nhỏ nhất ở đây cũng
 * giúp hàm thuần giữ đúng luật nếu được gọi với dữ liệu replay có bản ghi lặp.
 */
export function questionTop3(input: {
  questionInstanceId: string;
  correctOptionId: string;
  openedAtMs: number | null;
  voided?: boolean;
  answers: readonly QuestionRankingAnswer[];
}): Top3RankingResult | null {
  if (input.openedAtMs === null || !Number.isFinite(input.openedAtMs) || input.voided) return null;

  const firstAnswerByPlayer = new Map<string, QuestionRankingAnswer>();
  const orderedAnswers = [...input.answers].sort(
    (a, b) => a.answerId - b.answerId || compareText(a.playerId, b.playerId),
  );
  for (const answer of orderedAnswers) {
    if (answer.questionInstanceId !== input.questionInstanceId || firstAnswerByPlayer.has(answer.playerId) ||
      !Number.isFinite(answer.receivedAtMs) || answer.receivedAtMs < input.openedAtMs) continue;
    firstAnswerByPlayer.set(answer.playerId, answer);
  }

  const correct = [...firstAnswerByPlayer.values()]
    .filter((answer) => answer.optionId === input.correctOptionId)
    .map((answer) => ({
      playerId: answer.playerId,
      safeDisplayName: answer.safeDisplayName,
      metricValue: answer.receivedAtMs - input.openedAtMs!,
      answerId: answer.answerId,
    }))
    .sort((a, b) => a.metricValue - b.metricValue || a.answerId - b.answerId || compareText(a.playerId, b.playerId));

  let rank = 0;
  const ranked = correct.map((entry, index) => {
    const previous = correct[index - 1];
    const next = correct[index + 1];
    const tiedPrevious = previous?.metricValue === entry.metricValue;
    const tiedNext = next?.metricValue === entry.metricValue;
    if (!tiedPrevious) rank = index + 1;
    return {
      playerId: entry.playerId,
      safeDisplayName: entry.safeDisplayName,
      rank,
      metricValue: entry.metricValue,
      metricUnit: 'ms' as const,
      tied: tiedPrevious || tiedNext,
    };
  });
  const entries = ranked.slice(0, 3);
  const lastVisible = ranked[2];
  let tiedOverflowCount = 0;
  if (ranked.length > 3 && lastVisible) {
    for (let i = 3; i < ranked.length && ranked[i]!.metricValue === lastVisible.metricValue; i += 1)
      tiedOverflowCount += 1;
  }
  return { entries, totalQualified: ranked.length, tiedOverflowCount };
}

/** One-pass ranking for persistence-backed answers, unique per player/question. */
export function questionTop3UniqueAnswers(input: {
  questionInstanceId: string;
  correctOptionId: string;
  openedAtMs: number | null;
  answers: readonly UniqueQuestionRankingAnswer[];
  resolveSafeDisplayName?: (playerId: string, fallback: string) => string;
}): Top3RankingResult | null {
  if (input.openedAtMs === null || !Number.isFinite(input.openedAtMs)) return null;
  const safeName = input.resolveSafeDisplayName ?? ((_playerId: string, fallback: string) => fallback);
  const top: { answer: UniqueQuestionRankingAnswer; metricValue: number }[] = [];
  let totalQualified = 0;
  const metricFor = (answer: UniqueQuestionRankingAnswer) => answer.receivedAtMs - input.openedAtMs!;
  const isCorrectAnswer = (answer: UniqueQuestionRankingAnswer) =>
    answer.questionInstanceId === input.questionInstanceId &&
    (answer.optionId ?? answer.option) === input.correctOptionId &&
    Number.isFinite(answer.receivedAtMs) && answer.receivedAtMs >= input.openedAtMs!;
  const compareCandidate = (
    a: { answer: UniqueQuestionRankingAnswer; metricValue: number },
    b: { answer: UniqueQuestionRankingAnswer; metricValue: number },
  ) => a.metricValue - b.metricValue || a.answer.answerId - b.answer.answerId || compareText(a.answer.playerId, b.answer.playerId);

  for (const answer of input.answers) {
    if (!isCorrectAnswer(answer)) continue;
    totalQualified += 1;
    const candidate = { answer, metricValue: metricFor(answer) };
    let index = 0;
    while (index < top.length && compareCandidate(top[index]!, candidate) <= 0) index += 1;
    if (index < 3) {
      top.splice(index, 0, candidate);
      if (top.length > 3) top.pop();
    }
  }
  if (top.length === 0) return { entries: [], totalQualified: 0, tiedOverflowCount: 0 };

  let tiedOverflowCount = 0;
  if (top.length === 3) {
    const cutoff = top[2]!.metricValue;
    let atCutoff = 0;
    for (const answer of input.answers)
      if (isCorrectAnswer(answer) && metricFor(answer) === cutoff) atCutoff += 1;
    tiedOverflowCount = Math.max(0, atCutoff - top.filter((candidate) => candidate.metricValue === cutoff).length);
  }
  let rank = 0;
  const entries = top.map(({ answer, metricValue }, index) => {
    const previous = top[index - 1];
    const next = top[index + 1];
    const tiedPrevious = previous?.metricValue === metricValue;
    const tiedNext = next?.metricValue === metricValue || (index === 2 && tiedOverflowCount > 0);
    if (!tiedPrevious) rank = index + 1;
    return {
      playerId: answer.playerId,
      safeDisplayName: safeName(answer.playerId, answer.safeDisplayName || answer.displayName || 'Người chơi'),
      rank,
      metricValue,
      metricUnit: 'ms' as const,
      tied: tiedPrevious || tiedNext,
    };
  });
  return { entries, totalQualified, tiedOverflowCount };
}

/** Chia câu hỏi thành các chặng có chỉ số câu 1-based; chặng cuối được phép ngắn. */
export function stageDefinitions(questionCount: number, leaderboardInterval: number): StageDefinition[] {
  if (!Number.isInteger(questionCount) || questionCount < 0)
    throw new RangeError('questionCount phải là số nguyên không âm.');
  if (!Number.isInteger(leaderboardInterval) || leaderboardInterval < 1)
    throw new RangeError('leaderboardInterval phải là số nguyên dương.');

  const stages: StageDefinition[] = [];
  for (let first = 1, stageIndex = 1; first <= questionCount; first += leaderboardInterval, stageIndex += 1) {
    const last = Math.min(questionCount, first + leaderboardInterval - 1);
    stages.push({
      stageId: `STAGE_${stageIndex}`,
      stageIndex,
      firstQuestionIndex: first,
      lastQuestionIndex: last,
    });
  }
  return stages;
}

export type RankingStageQuestion = { questionInstanceId: string; questionIndex: number };
export type RankingStageAnswer = {
  questionInstanceId: string;
  playerId: string;
  safeDisplayName?: string;
  displayName?: string;
};
export type RankingScoreEvent = { questionInstanceId: string; playerId: string; reason: string; points: number };
export type StageScore = { playerId: string; safeDisplayName: string; stageScore: number; correctCount: number };
const isCorrectScoreEvent = (reason: string) => reason === 'CORRECT' || reason === 'CORRECT_TOTAL' ||
  reason === 'VOID_REVERSAL:CORRECT' || reason === 'VOID_REVERSAL:CORRECT_TOTAL';

/**
 * Gom điểm từ score_events theo câu thuộc chặng. Bao gồm cả sự kiện đảo điểm
 * (VOID_REVERSAL), để tổng điểm chặng bằng đúng tổng sổ cái của vòng.
 */
export function stageScores(
  stage: StageDefinition,
  questions: readonly RankingStageQuestion[],
  answers: readonly RankingStageAnswer[],
  scoreEvents: readonly RankingScoreEvent[],
  resolveSafeDisplayName: (playerId: string, fallback: string) => string = (_playerId, fallback) => fallback,
): StageScore[] {
  const stageQuestionIds = new Set(
    questions
      .filter((question) => question.questionIndex >= stage.firstQuestionIndex &&
        question.questionIndex <= stage.lastQuestionIndex)
      .map((question) => question.questionInstanceId),
  );
  const byPlayer = new Map<string, { safeDisplayName: string; stageScore: number }>();
  const correctNetByQuestion = new Map<string, Map<string, number>>();
  const ensure = (playerId: string, safeDisplayName: string) => {
    let current = byPlayer.get(playerId);
    if (!current) {
      current = { safeDisplayName, stageScore: 0 };
      byPlayer.set(playerId, current);
    } else if (safeDisplayName && (!current.safeDisplayName || current.safeDisplayName === 'Người chơi')) {
      current.safeDisplayName = safeDisplayName;
    }
    return current;
  };

  for (const answer of answers) {
    if (stageQuestionIds.has(answer.questionInstanceId)) {
      const fallback = answer.safeDisplayName || answer.displayName || 'Người chơi';
      ensure(answer.playerId, resolveSafeDisplayName(answer.playerId, fallback));
    }
  }

  for (const event of scoreEvents) {
    if (!stageQuestionIds.has(event.questionInstanceId)) continue;
    const player = ensure(event.playerId, 'Người chơi');
    player.stageScore += event.points;
    if (isCorrectScoreEvent(event.reason)) {
      const questionNet = correctNetByQuestion.get(event.questionInstanceId) ?? new Map<string, number>();
      questionNet.set(event.playerId, (questionNet.get(event.playerId) ?? 0) + event.points);
      correctNetByQuestion.set(event.questionInstanceId, questionNet);
    }
  }

  const correctCounts = new Map<string, number>();
  for (const questionNet of correctNetByQuestion.values())
    for (const [playerId, points] of questionNet)
      if (points > 0) correctCounts.set(playerId, (correctCounts.get(playerId) ?? 0) + 1);
  return [...byPlayer.entries()]
    .map(([playerId, values]) => ({
      playerId,
      safeDisplayName: values.safeDisplayName || 'Người chơi',
      stageScore: values.stageScore,
      correctCount: correctCounts.get(playerId) ?? 0,
    }));
}

/** Fast path for a checkpoint covering exactly one closed question. */
export function singleQuestionStageScores(
  questionInstanceId: string,
  answers: readonly RankingStageAnswer[],
  scoreEvents: readonly RankingScoreEvent[],
  resolveSafeDisplayName: (playerId: string, fallback: string) => string = (_playerId, fallback) => fallback,
): StageScore[] {
  const byPlayer = new Map<string, { safeDisplayName: string; stageScore: number; correctNet: number }>();
  const ensure = (playerId: string, safeDisplayName: string) => {
    let current = byPlayer.get(playerId);
    if (!current) {
      current = { safeDisplayName, stageScore: 0, correctNet: 0 };
      byPlayer.set(playerId, current);
    } else if (safeDisplayName && (!current.safeDisplayName || current.safeDisplayName === 'Người chơi')) {
      current.safeDisplayName = safeDisplayName;
    }
    return current;
  };

  for (const answer of answers) {
    if (answer.questionInstanceId !== questionInstanceId) continue;
    const fallback = answer.safeDisplayName || answer.displayName || 'Người chơi';
    ensure(answer.playerId, resolveSafeDisplayName(answer.playerId, fallback));
  }
  for (const event of scoreEvents) {
    if (event.questionInstanceId !== questionInstanceId) continue;
    const player = ensure(event.playerId, 'Người chơi');
    player.stageScore += event.points;
    if (isCorrectScoreEvent(event.reason))
      player.correctNet += event.points;
  }
  return [...byPlayer].map(([playerId, values]) => ({
    playerId,
    safeDisplayName: values.safeDisplayName || 'Người chơi',
    stageScore: values.stageScore,
    correctCount: values.correctNet > 0 ? 1 : 0,
  }));
}

/** Top 3 chặng: điểm giảm dần → câu đúng giảm dần → đồng hạng. */
export function stageTop3(stageScoresForStage: readonly StageScore[]): Top3RankingResult {
  const compare = (a: StageScore, b: StageScore) =>
    b.stageScore - a.stageScore || b.correctCount - a.correctCount || compareText(a.playerId, b.playerId);
  const top: StageScore[] = [];
  for (const candidate of stageScoresForStage) {
    const insertionIndex = top.findIndex((current) => compare(candidate, current) < 0);
    if (insertionIndex === -1) {
      if (top.length < 3) top.push(candidate);
    } else {
      top.splice(insertionIndex, 0, candidate);
      if (top.length > 3) top.pop();
    }
  }
  const entries: RankedEntry[] = [];
  let rank = 0;
  for (let index = 0; index < top.length; index += 1) {
    const entry = top[index]!;
    const previous = top[index - 1];
    const next = top[index + 1];
    const sameAsPrevious = previous?.stageScore === entry.stageScore && previous.correctCount === entry.correctCount;
    const sameAsNext = next?.stageScore === entry.stageScore && next.correctCount === entry.correctCount;
    if (!sameAsPrevious) rank = index + 1;
    entries.push({
      playerId: entry.playerId,
      safeDisplayName: entry.safeDisplayName,
      rank,
      metricValue: entry.stageScore,
      metricUnit: 'points',
      tied: sameAsPrevious || sameAsNext,
    });
  }
  const lastVisible = top[2];
  let tiedOverflowCount = 0;
  if (lastVisible) {
    const tiedAtCutoff = stageScoresForStage.filter((entry) =>
      entry.stageScore === lastVisible.stageScore && entry.correctCount === lastVisible.correctCount).length;
    const tiedVisible = top.filter((entry) =>
      entry.stageScore === lastVisible.stageScore && entry.correctCount === lastVisible.correctCount).length;
    tiedOverflowCount = Math.max(0, tiedAtCutoff - tiedVisible);
  }
  return { entries, totalQualified: stageScoresForStage.length, tiedOverflowCount };
}

function compareText(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}
