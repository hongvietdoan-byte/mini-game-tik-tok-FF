import type { AchievementId as ContractAchievementId, RankedEntry, RankingScope, StageDefinition } from '@quiz/contracts';

export type AchievementId = ContractAchievementId;

export type AchievementDefinition = {
  id: AchievementId;
  scope: RankingScope;
  metricKey: string;
  topLimit: number | null;
  policy: 'RANK' | 'COUNT_ONLY' | 'REUSE_PHASE1';
  label: string;
  minimum?: number;
  minimumAnswers?: number;
};

/** Registry IDs không đổi theo theme; theme chỉ đổi phần trình bày ở Phase 4. */
export const ACHIEVEMENT_REGISTRY: readonly AchievementDefinition[] = [
  { id: 'FASTEST_CORRECT', scope: 'QUESTION', metricKey: 'responseMs', topLimit: 3, policy: 'REUSE_PHASE1', label: 'ĐÚNG NHANH NHẤT' },
  { id: 'STAGE_CHAMPION', scope: 'STAGE', metricKey: 'stageScore', topLimit: 3, policy: 'REUSE_PHASE1', label: 'QUÁN QUÂN CHẶNG' },
  { id: 'LONGEST_STREAK', scope: 'ROUND', metricKey: 'longestStreak', topLimit: 3, policy: 'RANK', label: 'CHUỖI ĐÚNG DÀI NHẤT', minimum: 3 },
  { id: 'MOST_CORRECT', scope: 'ROUND', metricKey: 'correctCount', topLimit: 5, policy: 'RANK', label: 'NHIỀU CÂU ĐÚNG NHẤT' },
  { id: 'COMEBACK', scope: 'STAGE', metricKey: 'placesImproved', topLimit: 3, policy: 'RANK', label: 'LỘI NGƯỢC DÒNG', minimum: 1, minimumAnswers: 3 },
  { id: 'PERFECT_STAGE', scope: 'STAGE', metricKey: 'playerCount', topLimit: null, policy: 'COUNT_ONLY', label: 'CHẶNG HOÀN HẢO' },
  { id: 'FULL_PARTICIPATION', scope: 'ROUND', metricKey: 'playerCount', topLimit: null, policy: 'COUNT_ONLY', label: 'THAM GIA TRỌN VẸN' },
  { id: 'FIRST_CORRECT', scope: 'ROUND', metricKey: 'playerCount', topLimit: null, policy: 'COUNT_ONLY', label: 'ĐÃ CÓ CÂU TRẢ LỜI ĐÚNG' },
  { id: 'ROUND_CHAMPION', scope: 'ROUND', metricKey: 'score', topLimit: 3, policy: 'REUSE_PHASE1', label: 'QUÁN QUÂN TOÀN TRẬN' },
] as const;

export type AchievementQuestion = {
  questionInstanceId: string;
  questionIndex: number;
  status: 'PENDING' | 'OPEN' | 'CLOSED' | 'VOIDED';
};
export type AchievementAnswer = {
  questionInstanceId: string;
  playerId: string;
  optionId?: string;
  safeDisplayName?: string;
  /** Runtime round cache stores the already-filtered name under this field. */
  displayName?: string;
};
export type AchievementScoreEvent = {
  questionInstanceId: string;
  playerId: string;
  reason: string;
  points: number;
};
export type AchievementLeaderboardSnapshot = {
  questionInstanceId: string | null;
  entries: readonly Pick<RankedEntry, 'playerId' | 'rank'>[];
};

export type AchievementSnapshotResult = {
  achievementId: AchievementId;
  scope: Exclude<RankingScope, 'QUESTION'>;
  scopeId: string;
  metricKey: string;
  entries: RankedEntry[];
  totalQualified: number;
  tiedOverflowCount: number;
  /** Chỉ dùng cho danh hiệu cộng đồng; không tạo danh sách người thắng giả. */
  aggregateCount?: number;
  /** Người nhận thật gồm cả người đồng hạng vượt cutoff; chỉ gửi persistence, không gửi public. */
  awardEntries: RankedEntry[];
};

export type AchievementEvaluationInput = {
  roundId: string;
  questions: readonly AchievementQuestion[];
  answers: readonly AchievementAnswer[];
  /** True for persistence-backed runtime answers, unique by question/player. */
  answersUniquePerQuestion?: boolean;
  scoreEvents: readonly AchievementScoreEvent[];
  leaderboardSnapshots: readonly AchievementLeaderboardSnapshot[];
};

export type RoundAchievementPlayerSummary = {
  playerId: string;
  safeDisplayName: string;
  correctCount: number;
  answeredCount: number;
  longestStreak: number;
};

type MetricPlayer = { playerId: string; safeDisplayName: string; metricValue: number };
const compareText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;

function topCandidates(players: readonly MetricPlayer[], limit: number): readonly MetricPlayer[] {
  if (players.length <= limit) return players;
  const counts = new Map<number, number>();
  for (const player of players) counts.set(player.metricValue, (counts.get(player.metricValue) ?? 0) + 1);
  const values = [...counts.keys()].sort((a, b) => b - a);
  let seen = 0;
  let threshold = values[values.length - 1]!;
  for (const value of values) {
    seen += counts.get(value)!;
    if (seen >= limit) {
      threshold = value;
      break;
    }
  }
  return players.filter((player) => player.metricValue >= threshold);
}

const answerName = (answer: AchievementAnswer) => answer.safeDisplayName || answer.displayName || 'Người chơi';
const correctScoreEventSign = (reason: string): 1 | -1 | 0 => {
  if (reason === 'CORRECT' || reason === 'CORRECT_TOTAL') return 1;
  if (reason === 'VOID_REVERSAL:CORRECT' || reason === 'VOID_REVERSAL:CORRECT_TOTAL') return -1;
  return 0;
};

function rankMetric(
  players: readonly MetricPlayer[],
  achievementId: AchievementId,
  scope: 'ROUND' | 'STAGE',
  scopeId: string,
  metricKey: string,
  metricUnit: RankedEntry['metricUnit'],
  limit: number,
): AchievementSnapshotResult {
  const candidates = topCandidates(players, limit);
  const ordered = [...candidates].sort((a, b) => b.metricValue - a.metricValue || compareText(a.playerId, b.playerId));
  let rank = 0;
  const ranked = ordered.map((player, index) => {
    const previous = ordered[index - 1];
    const next = ordered[index + 1];
    const tiedPrevious = previous?.metricValue === player.metricValue;
    const tiedNext = next?.metricValue === player.metricValue;
    if (!tiedPrevious) rank = index + 1;
    return {
      playerId: player.playerId,
      safeDisplayName: player.safeDisplayName || 'Người chơi',
      rank,
      metricValue: player.metricValue,
      metricUnit,
      tied: tiedPrevious || tiedNext,
    } satisfies RankedEntry;
  });
  const entries = ranked.slice(0, limit);
  const cutoff = ranked[limit - 1];
  let tiedOverflowCount = 0;
  if (cutoff) {
    for (let index = limit; index < ranked.length && ranked[index]!.metricValue === cutoff.metricValue; index += 1)
      tiedOverflowCount += 1;
  }
  const awardEntries = cutoff ? ranked.filter((entry) => entry.rank <= cutoff.rank) : ranked;
  return { achievementId, scope, scopeId, metricKey, entries, awardEntries, totalQualified: players.length, tiedOverflowCount };
}

function countOnly(
  achievementId: AchievementId,
  scope: 'ROUND' | 'STAGE',
  scopeId: string,
  count: number,
): AchievementSnapshotResult {
  return {
    achievementId, scope, scopeId, metricKey: 'playerCount', entries: [],
    totalQualified: count, tiedOverflowCount: 0, aggregateCount: count, awardEntries: [],
  };
}

/** Tính các danh hiệu toàn trận đã chốt. Hàm thuần, không đụng DB hay thay đổi scoring. */
export function evaluateRoundAchievements(
  input: AchievementEvaluationInput,
  resolveSafeDisplayName: (playerId: string, fallback: string) => string = (_playerId, fallback) => fallback,
): AchievementSnapshotResult[] {
  const questions = [...input.questions].filter((question) => question.status === 'CLOSED')
    .sort((a, b) => a.questionIndex - b.questionIndex);
  const validQuestionIds = new Set(questions.map((question) => question.questionInstanceId));
  const questionIndexById = new Map(questions.map((question) => [question.questionInstanceId, question.questionIndex]));
  const correctByQuestion = new Map<string, Map<string, number>>();
  for (const event of input.scoreEvents) {
    const sign = correctScoreEventSign(event.reason);
    if (!validQuestionIds.has(event.questionInstanceId) || sign === 0) continue;
    const byPlayer = correctByQuestion.get(event.questionInstanceId) ?? new Map<string, number>();
    byPlayer.set(event.playerId, (byPlayer.get(event.playerId) ?? 0) + sign);
    correctByQuestion.set(event.questionInstanceId, byPlayer);
  }

  // Aggregate answers directly instead of materializing normalized answer maps,
  // per-player question/index sets, and a second set of composite pair keys.
  const seenByQuestion = new Map<string, Set<string>>();
  const players = new Map<string, {
    safeDisplayName: string;
    firstQuestionIndex: number;
    answerCount: number;
    correctCount: number;
    correctQuestionIds: Set<string>;
  }>();
  for (const answer of input.answers) {
    const questionIndex = questionIndexById.get(answer.questionInstanceId);
    if (questionIndex === undefined) continue;
    const seenPlayers = seenByQuestion.get(answer.questionInstanceId) ?? new Set<string>();
    if (seenPlayers.has(answer.playerId)) continue;
    seenPlayers.add(answer.playerId);
    seenByQuestion.set(answer.questionInstanceId, seenPlayers);

    const player = players.get(answer.playerId) ?? {
      safeDisplayName: 'Người chơi',
      firstQuestionIndex: questionIndex,
      answerCount: 0,
      correctCount: 0,
      correctQuestionIds: new Set<string>(),
    };
    player.answerCount += 1;
    player.firstQuestionIndex = Math.min(player.firstQuestionIndex, questionIndex);
    if (!player.safeDisplayName || player.safeDisplayName === 'Người chơi')
      player.safeDisplayName = resolveSafeDisplayName(answer.playerId, answerName(answer)) || 'Người chơi';
    if ((correctByQuestion.get(answer.questionInstanceId)?.get(answer.playerId) ?? 0) > 0) {
      player.correctCount += 1;
      player.correctQuestionIds.add(answer.questionInstanceId);
    }
    players.set(answer.playerId, player);
  }

  const longestStreak = new Map<string, number>();
  const correctCounts = new Map<string, number>();
  let fullyParticipating = 0;
  for (const [playerId, player] of players) {
    let current = 0;
    let longest = 0;
    for (const question of questions) {
      if (question.questionIndex < player.firstQuestionIndex) continue; // Người vào muộn không bị tính các câu trước khi tham gia.
      current = player.correctQuestionIds.has(question.questionInstanceId) ? current + 1 : 0;
      longest = Math.max(longest, current);
    }
    longestStreak.set(playerId, longest);
    if (player.correctCount > 0) correctCounts.set(playerId, player.correctCount);
    if (player.answerCount === validQuestionIds.size) fullyParticipating += 1;
  }

  const streakDefinition = ACHIEVEMENT_REGISTRY.find((definition) => definition.id === 'LONGEST_STREAK')!;
  const streakPlayers = [...longestStreak].filter(([, value]) => value >= (streakDefinition.minimum ?? 0))
    .map(([playerId, metricValue]) => ({ playerId, safeDisplayName: players.get(playerId)?.safeDisplayName ?? 'Người chơi', metricValue }));
  const correctPlayers = [...correctCounts].filter(([, value]) => value > 0)
    .map(([playerId, metricValue]) => ({ playerId, safeDisplayName: players.get(playerId)?.safeDisplayName ?? 'Người chơi', metricValue }));

  return [
    rankMetric(streakPlayers, 'LONGEST_STREAK', 'ROUND', input.roundId, 'longestStreak', 'questions', 3),
    rankMetric(correctPlayers, 'MOST_CORRECT', 'ROUND', input.roundId, 'correctCount', 'questions', 5),
    countOnly('FULL_PARTICIPATION', 'ROUND', input.roundId, fullyParticipating),
    countOnly('FIRST_CORRECT', 'ROUND', input.roundId, correctPlayers.length),
  ];
}

/** Builds the final round snapshots from totals maintained as questions close. */
export function evaluateRoundAchievementSummary(
  roundId: string,
  closedQuestionCount: number,
  players: Iterable<RoundAchievementPlayerSummary>,
  part?: 'STREAK' | 'REST',
): AchievementSnapshotResult[] {
  const streakPlayers: MetricPlayer[] | null = part === 'REST' ? null : [];
  const correctPlayers: MetricPlayer[] | null = part === 'STREAK' ? null : [];
  let fullyParticipating = 0;
  for (const player of players) {
    if (streakPlayers && player.longestStreak >= 3)
      streakPlayers.push({ playerId: player.playerId, safeDisplayName: player.safeDisplayName || 'Người chơi', metricValue: player.longestStreak });
    if (correctPlayers && player.correctCount > 0)
      correctPlayers.push({ playerId: player.playerId, safeDisplayName: player.safeDisplayName || 'Người chơi', metricValue: player.correctCount });
    if (part !== 'STREAK' && player.answeredCount === closedQuestionCount) fullyParticipating += 1;
  }
  const results: AchievementSnapshotResult[] = [];
  if (streakPlayers)
    results.push(rankMetric(streakPlayers, 'LONGEST_STREAK', 'ROUND', roundId, 'longestStreak', 'questions', 3));
  if (correctPlayers) {
    results.push(rankMetric(correctPlayers, 'MOST_CORRECT', 'ROUND', roundId, 'correctCount', 'questions', 5));
    results.push(countOnly('FULL_PARTICIPATION', 'ROUND', roundId, fullyParticipating));
    results.push(countOnly('FIRST_CORRECT', 'ROUND', roundId, correctPlayers.length));
  }
  return results;
}

function latestSnapshotsByQuestion(snapshots: readonly AchievementLeaderboardSnapshot[]) {
  const latest = new Map<string, AchievementLeaderboardSnapshot>();
  for (const snapshot of snapshots) if (snapshot.questionInstanceId) latest.set(snapshot.questionInstanceId, snapshot);
  return latest;
}

/** Tính danh hiệu của chặng đã chốt; hạng comeback chỉ dựa trên snapshot cuối hai chặng. */
export function evaluateStageAchievements(
  input: AchievementEvaluationInput,
  stage: StageDefinition,
  resolveSafeDisplayName: (playerId: string, fallback: string) => string = (_playerId, fallback) => fallback,
): AchievementSnapshotResult[] {
  const stageQuestions = input.questions.filter((question) =>
    question.questionIndex >= stage.firstQuestionIndex && question.questionIndex <= stage.lastQuestionIndex &&
    question.status === 'CLOSED');
  const stageQuestionIds = new Set(stageQuestions.map((question) => question.questionInstanceId));
  if (input.answersUniquePerQuestion && stageQuestionIds.size <= 1) {
    let perfectCount = 0;
    if (stageQuestionIds.size === 1) {
      const [questionId] = stageQuestionIds;
      for (const event of input.scoreEvents)
        if (event.questionInstanceId === questionId && correctScoreEventSign(event.reason) === 1 && event.points > 0)
          perfectCount += 1;
    }
    const results = [countOnly('PERFECT_STAGE', 'STAGE', stage.stageId, perfectCount)];
    const comebackMinimumAnswers = ACHIEVEMENT_REGISTRY.find((definition) => definition.id === 'COMEBACK')?.minimumAnswers ?? 0;
    if (stage.stageIndex <= 1 || stageQuestionIds.size < comebackMinimumAnswers) return results;
  }
  const correctByQuestion = new Map<string, Map<string, number>>();
  for (const event of input.scoreEvents) {
    const sign = correctScoreEventSign(event.reason);
    if (!stageQuestionIds.has(event.questionInstanceId) || sign === 0) continue;
    const playerCounts = correctByQuestion.get(event.questionInstanceId) ?? new Map<string, number>();
    playerCounts.set(event.playerId, (playerCounts.get(event.playerId) ?? 0) + sign);
    correctByQuestion.set(event.questionInstanceId, playerCounts);
  }

  const players = new Map<string, { safeDisplayName: string; answerCount: number; correctCount: number }>();
  const seenByQuestion = input.answersUniquePerQuestion ? null : new Map<string, Set<string>>();
  for (const answer of input.answers) {
    if (!stageQuestionIds.has(answer.questionInstanceId)) continue;
    if (seenByQuestion) {
      const seenPlayers = seenByQuestion.get(answer.questionInstanceId) ?? new Set<string>();
      if (seenPlayers.has(answer.playerId)) continue;
      seenPlayers.add(answer.playerId);
      seenByQuestion.set(answer.questionInstanceId, seenPlayers);
    }
    const resolvedName = resolveSafeDisplayName(answer.playerId, answerName(answer)) || 'Người chơi';
    const player = players.get(answer.playerId) ?? {
      safeDisplayName: resolvedName, answerCount: 0, correctCount: 0,
    };
    player.answerCount += 1;
    if ((correctByQuestion.get(answer.questionInstanceId)?.get(answer.playerId) ?? 0) > 0) player.correctCount += 1;
    if (player.safeDisplayName === 'Người chơi' && resolvedName !== 'Người chơi') player.safeDisplayName = resolvedName;
    players.set(answer.playerId, player);
  }

  const perfectCount = stageQuestionIds.size > 0
    ? [...players.values()].filter((player) => player.answerCount === stageQuestionIds.size &&
      player.correctCount === stageQuestionIds.size).length
    : 0;
  const results = [countOnly('PERFECT_STAGE', 'STAGE', stage.stageId, perfectCount)];
  if (stage.stageIndex <= 1) return results;

  const snapshotAtQuestion = (questionIndex: number) => {
    const ordered = [...input.questions].filter((question) => question.questionIndex <= questionIndex)
      .sort((a, b) => b.questionIndex - a.questionIndex);
    for (const question of ordered) {
      const snapshot = snapshots.get(question.questionInstanceId);
      if (snapshot) return snapshot;
    }
    return undefined;
  };
  const snapshots = latestSnapshotsByQuestion(input.leaderboardSnapshots);
  const currentEntries = snapshotAtQuestion(stage.lastQuestionIndex)?.entries ?? [];
  const previousEntries = snapshotAtQuestion(stage.firstQuestionIndex - 1)?.entries ?? [];
  const currentRanks = new Map(currentEntries.map((entry) => [entry.playerId, entry.rank]));
  const previousRanks = new Map(previousEntries.map((entry) => [entry.playerId, entry.rank]));
  const comebackPlayers: MetricPlayer[] = [];
  for (const [playerId, rankNow] of currentRanks) {
    const rankBefore = previousRanks.get(playerId);
    const placesImproved = rankBefore === undefined ? 0 : rankBefore - rankNow;
    const player = players.get(playerId);
    if (rankBefore === undefined || placesImproved <= 0 ||
      (player?.answerCount ?? 0) < (ACHIEVEMENT_REGISTRY.find((definition) => definition.id === 'COMEBACK')?.minimumAnswers ?? 3)) continue;
    comebackPlayers.push({ playerId, safeDisplayName: player?.safeDisplayName ?? 'Người chơi', metricValue: placesImproved });
  }
  results.push(rankMetric(comebackPlayers, 'COMEBACK', 'STAGE', stage.stageId, 'placesImproved', 'places', 3));
  return results;
}

