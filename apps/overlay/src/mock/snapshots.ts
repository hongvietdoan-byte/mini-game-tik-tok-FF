import type { GameState, McState, PublicLeaderboardEntry, PublicPodium, PublicSnapshot, QuestionTop3View, RankedEntry, Scene } from '@quiz/contracts';
import { INITIAL_TEST_SAFE_ZONE, type AudienceView } from '@quiz/contracts';
import { createAudienceState, createSlots, onPlayerJoined } from '@quiz/audience-engine';
import type { PublicThrone, SnapshotWithThrone } from '../throne';

/** Mã chibi theo kho tách nền (assets-local/chibi). Không có ảnh → overlay tự dùng hình giữ chỗ. */
const MOCK_CHIBI = ['chibi-002-a124', 'chibi-004-alvaro', 'chibi-005-andrew', 'chibi-006-antonio', 'chibi-007-caroline', 'chibi-008-clu',
  'chibi-009-d-bee', 'chibi-010-dasha', 'chibi-002-a124', 'chibi-012-ford', 'chibi-013-hayato', 'chibi-014-homer', 'chibi-015-ignis',
  'chibi-016-iris', 'chibi-017-joseph', 'chibi-018-jota', 'chibi-008-clu', 'chibi-020-kairos', 'chibi-021-kapella', 'chibi-022-kassie'];

/** 30 ghế mock (tên hư cấu, gồm tên dài / emoji / chuỗi giống HTML) — toạ độ lấy từ cùng audience-engine như server. */
const MOCK_NAMES = [
  'FFVN.Kelly', 'StormKing', 'BVD.Champion', 'Choco.M', 'Hami',
  'Nyla_xinch', 'Lophgg', 'my.mitmeo', 'coheo246', 'Diemmy',
  'ThuyTrang', 'Hồ Anh Tuấn', 'Mai Linh', 'kho kho', 'TEENHAYQUAYCUOP',
  'Nhân cách', 'Tú Toàn', 'Huy Vũ', 'thảo cute', 'Bé cua 2k',
  'Phươngg', 'Xunx', 'Trần Khoa', 'sóng chó điên 99', '34a.',
  'LMHxr76', 'Muốn học giỏi', 'Lananh', 'nguyenhuyen', 'Mai Trí Đức',
];
function mockAudience(withResults: boolean, seated = 30, excludedName?: string, capacity = 30): AudienceView {
  const slots = createSlots(capacity / 5, 5);
  let state = createAudienceState(slots);
  for (let index = 0; index < seated; index += 1)
    state = onPlayerJoined(state, `audience-demo-${index}`, index).state;
  const playerIndex = new Map(Array.from({ length: seated }, (_, index) => [`audience-demo-${index}`, index]));
  const names = new Map(Array.from({ length: seated }, (_, index) => [`audience-demo-${index}`, MOCK_NAMES[index]!]));
  return {
    rotationId: 3,
    queued: state.queue.length,
    total: seated + state.queue.length,
    seats: slots.map((slot) => {
      const occupant = state.seats[slot.slotId];
      const index = occupant ? playerIndex.get(occupant.playerId) ?? 0 : 0;
      const safeDisplayName = occupant ? names.get(occupant.playerId) ?? 'Khán giả' : '';
      const matchingLeader = leaderboard.find((entry) => entry.safeDisplayName === safeDisplayName);
      return {
        ...slot,
        occupant: occupant && safeDisplayName !== excludedName ? {
          safeDisplayName,
          characterId: matchingLeader?.characterId ?? MOCK_CHIBI[(index * 7) % MOCK_CHIBI.length]!,
          pinned: index < 3,
          result: withResults ? (index % 3 === 0 ? 'wrong' : index % 5 === 0 ? 'none' : 'correct') : null,
        } : null,
      };
    }),
  };
}

function mockLobbyAudience(seated: number, capacity = 30, queued = 0): AudienceView {
  const slots = createSlots(capacity / 5, 5);
  let state = createAudienceState(slots);
  for (let index = 0; index < Math.min(seated, slots.length); index += 1)
    state = onPlayerJoined(state, `lobby-demo-${index}`, index).state;
  const seatedCount = Math.min(seated, slots.length);
  const names = new Map(Array.from({ length: seatedCount }, (_, index) => [`lobby-demo-${index}`, MOCK_NAMES[index]!]));
  return {
    rotationId: 0,
    queued: Math.max(queued, seated - slots.length),
    total: seatedCount + Math.max(queued, seated - slots.length),
    seats: slots.map((slot, index) => {
      const occupant = state.seats[slot.slotId];
      const safeDisplayName = occupant ? names.get(occupant.playerId) ?? 'Khán giả' : '';
      const matchingLeader = leaderboard.find((entry) => entry.safeDisplayName === safeDisplayName);
      return {
        ...slot,
        occupant: occupant ? {
          safeDisplayName,
          characterId: matchingLeader?.characterId ?? MOCK_CHIBI[index % MOCK_CHIBI.length]!,
          pinned: false,
          result: null,
        } : null,
      };
    }),
  };
}

const mockTopNames = ['FFVN.Kelly', 'StormKing', 'BVD.Champion', 'Choco.M', 'Hami', 'Nyla_xinch', 'Lophgg', 'my.mitmeo', 'coheo246', 'Diemmy'];
const mockTopScores = [1_500, 1_350, 1_300, 1_220, 1_180, 1_160, 1_120, 1_100, 1_080, 1_060];
const leaderboard: PublicLeaderboardEntry[] = Array.from({ length: 10 }, (_, index) => ({
  rank: index + 1,
  tied: false,
  playerId: `demo-player-${index + 1}`,
  safeDisplayName: mockTopNames[index]!,
  score: mockTopScores[index]!,
  correctCount: 15 - index,
  ...(index === 0 ? { top1Streak: 3 } : {}),
  characterId: ['chibi-020-kairos', 'chibi-016-iris', 'chibi-013-hayato', 'chibi-007-caroline', 'chibi-012-ford', 'chibi-009-d-bee', 'chibi-010-dasha', 'chibi-002-a124', 'chibi-017-joseph', 'chibi-021-kapella'][index]!,
}));
const scoreWidthLeaderboard = leaderboard.map((entry, index) => ({
  ...entry,
  score: [75, 1_250, 86, 1_100, 94, 980, 82, 870, 71, 760][index]!,
}));

const options = [
  { id: 'A' as const, text: '2 người' },
  { id: 'B' as const, text: '4 người' },
  { id: 'C' as const, text: '3 người' },
  { id: 'D' as const, text: '5 người' },
];

const fastestThroneMocks = Object.fromEntries(
  (['empty', 'held'] as const).flatMap((throne) => [1, 12, 24].flatMap((length) =>
    (['reveal', 'leaderboard'] as const).map((phase) => [
      `fastest-throne-${throne}-${length}-${phase}`,
      { scene: 'REVEAL' as Scene, state: phase === 'reveal' ? 'REVEAL' as GameState : 'LEADERBOARD' as GameState },
    ]),
  )),
) as Record<string, { scene: Scene; state: GameState }>;

const questionTop3Mocks: Record<string, { scene: Scene; state: GameState }> = {
  'top3-throne-empty-short-reveal': { scene: 'REVEAL', state: 'REVEAL' },
  'top3-throne-held-short-reveal': { scene: 'REVEAL', state: 'REVEAL' },
  'top3-throne-held-18-long-leaderboard': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'top3-throne-held-time-12-5-leaderboard': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'top3-throne-held-times-short-leaderboard': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'top3-throne-held-times-long-leaderboard': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'top3-throne-empty-long-reveal': { scene: 'REVEAL', state: 'REVEAL' },
  'top3-throne-held-long-leaderboard': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'top3-throne-empty-tie-reveal': { scene: 'REVEAL', state: 'REVEAL' },
  'top3-throne-empty-zero-reveal': { scene: 'REVEAL', state: 'REVEAL' },
  'top3-throne-held-one-reveal': { scene: 'REVEAL', state: 'REVEAL' },
  'top3-throne-held-two-leaderboard': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'top3-throne-held-short-leaderboard': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'top3-throne-held-cancelled': { scene: 'REVEAL', state: 'LEADERBOARD' },
};

function questionTop3ForMock(name: string): QuestionTop3View | null {
  if (name.endsWith('-cancelled')) return null;
  const timesLongSample = name.includes('-times-long-');
  const timesShortSample = name.includes('-times-short-');
  const time12_5Sample = name.includes('-time-12-5-');
  const rowsByCase: Record<string, { names: string[]; tied: boolean; overflow: number }> = {
    short: { names: ['StormKing', 'FFVN.Kelly', 'BVD.Champion'], tied: false, overflow: 0 },
    long18: { names: ['WinterlandsPlayer1', 'WinterlandsPlayer1', 'WinterlandsPlayer1'], tied: false, overflow: 0 },
    long: { names: ['Đỗ_Nguyễn⚡TốcĐộ_2026🔥ABC', 'Đỗ_Nguyễn⚡TốcĐộ_2026🔥ABC', 'Đỗ_Nguyễn⚡TốcĐộ_2026🔥ABC'], tied: false, overflow: 0 },
    tie: { names: ['StormKing', 'FFVN.Kelly', 'BVD.Champion'], tied: true, overflow: 3 },
    zero: { names: [], tied: false, overflow: 0 },
    one: { names: ['Ấ'], tied: false, overflow: 0 },
    two: { names: ['Ấ', 'ĐỗNguyễn⚡Tốc'], tied: false, overflow: 0 },
  };
  const selected = name.includes('-18-long-')
    ? rowsByCase.long18!
    : Object.entries(rowsByCase).find(([key]) => name.includes('-' + key + '-'))?.[1] ?? rowsByCase.short!;
  const entries: RankedEntry[] = selected.names.map((safeDisplayName, index) => ({
    playerId: 'top3-player-' + (index + 1),
    safeDisplayName,
    rank: selected.tied ? 1 : index + 1,
    metricValue: selected.tied ? 1_240 : time12_5Sample ? 12_500 : timesLongSample ? 19_900 : timesShortSample ? [10_300, 15_000, 19_900][index] ?? 19_900 : [1_240, 2_180, 3_450][index] ?? 1_240,
    metricUnit: 'ms',
    tied: selected.tied,
  }));
  return {
    questionInstanceId: 'demo-question-5',
    entries,
    totalQualified: entries.length + selected.overflow,
    tiedOverflowCount: selected.overflow,
    revision: 1,
  };
}

const sceneMap: Record<string, { scene: Scene; state: GameState }> = {
  lobby: { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-0': { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-7': { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-12': { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-15': { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-30': { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-queue': { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-30-countdown': { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-30-countdown-5': { scene: 'LOBBY', state: 'LOBBY' },
  'lobby-30-countdown-3': { scene: 'LOBBY', state: 'LOBBY' },
  prepare: { scene: 'QUESTION', state: 'PREPARE' },
  reading: { scene: 'QUESTION', state: 'READING' },
  'reading-longest': { scene: 'QUESTION', state: 'READING' },
  'reading-demo-006': { scene: 'QUESTION', state: 'READING' },
  'reading-grid-balance': { scene: 'QUESTION', state: 'READING' },
  question: { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-long-name': { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-longest': { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-demo-006': { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-long-answer': { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-grid-balance': { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-clamp-text': { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-live-long': { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-audience-7': { scene: 'QUESTION', state: 'ACCEPTING' },
  'question-audience-15': { scene: 'QUESTION', state: 'ACCEPTING' },
  // Hợp đồng V3: LEADERBOARD ngắn giữ scene REVEAL để vẫn hiện đáp án + Top 10 gọn.
  reveal: { scene: 'REVEAL', state: 'LEADERBOARD' },
  'reveal-grid-balance': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'reveal-zero-score': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'reveal-clamp-text': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'reveal-live-long': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'fastest-a': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'fastest-a-long': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'fastest-b': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'reveal-throne-empty': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'reveal-throne-held': { scene: 'REVEAL', state: 'LEADERBOARD' },
  top10: { scene: 'INTERIM_TOP10', state: 'LEADERBOARD' },
  'top10-zero-score': { scene: 'INTERIM_TOP10', state: 'LEADERBOARD' },
  'top10-zero-score-empty': { scene: 'INTERIM_TOP10', state: 'LEADERBOARD' },
  'top10-short': { scene: 'INTERIM_TOP10', state: 'LEADERBOARD' },
  'top10-long-name': { scene: 'INTERIM_TOP10', state: 'LEADERBOARD' },
  'top10-score-width': { scene: 'INTERIM_TOP10', state: 'LEADERBOARD' },
  'top10-xss': { scene: 'INTERIM_TOP10', state: 'LEADERBOARD' },
  'round-winner': { scene: 'ROUND_WINNER', state: 'ROUND_END' },
  'round-winner-long-name': { scene: 'ROUND_WINNER', state: 'ROUND_END' },
  'round-winner-tie': { scene: 'ROUND_WINNER', state: 'ROUND_END' },
  victory: { scene: 'VICTORY', state: 'VICTORY' },
  'victory-zero-score': { scene: 'VICTORY', state: 'VICTORY' },
  'victory-zero-score-empty': { scene: 'VICTORY', state: 'VICTORY' },
  'victory-tie': { scene: 'VICTORY', state: 'VICTORY' },
  'victory-name-test': { scene: 'VICTORY', state: 'VICTORY' },
  'victory-score-width': { scene: 'VICTORY', state: 'VICTORY' },
  'fastest-score-width': { scene: 'REVEAL', state: 'LEADERBOARD' },
  ...questionTop3Mocks,
  intermission: { scene: 'INTERMISSION', state: 'INTERMISSION' },
  'connection-lost': { scene: 'CONNECTION_LOST', state: 'CONNECTION_INTERRUPTED' },
  paused: { scene: 'QUESTION', state: 'PAUSED' },
  'throne-locked': { scene: 'LOBBY', state: 'LOBBY' },
  'throne-locked-question': { scene: 'QUESTION', state: 'ACCEPTING' },
  'throne-held': { scene: 'QUESTION', state: 'ACCEPTING' },
  'throne-change': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'throne-empty': { scene: 'QUESTION', state: 'ACCEPTING' },
  'throne-tie-top10': { scene: 'REVEAL', state: 'LEADERBOARD' },
  'throne-tie': { scene: 'VICTORY', state: 'VICTORY' },
  ...fastestThroneMocks,
};

function podium(tied: boolean): PublicPodium {
  const first = { ...leaderboard[0]!, safeDisplayName: 'FFVN.Kelly', score: 1_500 };
  const second = { ...leaderboard[1]!, safeDisplayName: 'StormKing', score: tied ? 1_500 : 1_350 };
  const third = { ...leaderboard[2]!, safeDisplayName: 'BVD.Champion', score: 1_300 };
  return {
    tieAcrossCutoff: tied,
    slots: [
      { place: 2, rank: tied ? 1 : 2, tied, entries: [{ ...second, rank: tied ? 1 : 2, tied, correctCount: tied ? first.correctCount : second.correctCount }] },
      { place: 1, rank: 1, tied, entries: [{ ...first, rank: 1, tied }] },
      { place: 3, rank: 3, tied: false, entries: [third] },
    ],
  };
}

function throneTiePodium(): PublicPodium {
  const demo = podium(true);
  const first = leaderboard[0]!;
  const holder = { ...leaderboard[1]!, rank: 1, tied: true, score: 1_500 };
  const other = { ...first, rank: 1, tied: true, score: 1_500 };
  return {
    tieAcrossCutoff: true,
    slots: [
      { place: 2, rank: 1, tied: true, entries: [other] },
      { place: 1, rank: 1, tied: true, entries: [holder] },
      ...demo.slots.filter((slot) => slot.place === 3),
    ],
  };
}

function scoreWidthPodium(): PublicPodium {
  const demo = podium(false);
  return {
    ...demo,
    slots: demo.slots.map((slot) => ({
      ...slot,
      entries: slot.entries.map((entry) => ({
        ...entry,
        score: slot.place === 1 ? 1_250 : slot.place === 2 ? 75 : 86,
      })),
    })),
  };
}

function zeroScorePodium(empty: boolean): PublicPodium {
  const demo = podium(false);
  return {
    ...demo,
    slots: demo.slots.map((slot) => ({
      ...slot,
      entries: slot.entries.map((entry) => ({
        ...entry,
        score: empty || slot.place === 3 ? 0 : entry.score,
      })),
    })),
  };
}

function victoryNameTestPodium(): PublicPodium {
  const demo = podium(true);
  return {
    ...demo,
    slots: demo.slots.map((slot) => {
      const entries = slot.entries.map((entry) => ({ ...entry, safeDisplayName: 'BVD.Championship' }));
      return {
        ...slot,
        entries: slot.place === 3
          ? [...entries, { ...entries[0]!, playerId: 'demo-player-long-name', safeDisplayName: 'BVD.ChampionshipXYZ' }]
          : entries,
      };
    }),
  };
}

function roundWinnerLongNamePodium(): PublicPodium {
  const demo = podium(false);
  return {
    ...demo,
    slots: demo.slots.map((slot) => ({
      ...slot,
      entries: slot.entries.map((entry) => ({ ...entry, safeDisplayName: 'BVD.ChampionshipXYZ' })),
    })),
  };
}

function firstGraphemes(text: string, count: number): string {
  return Array.from(new Intl.Segmenter('vi', { granularity: 'grapheme' }).segment(text), (part) => part.segment)
    .slice(0, count)
    .join('');
}

export function makeMockSnapshot(name: string, mcStateOverride?: McState): SnapshotWithThrone | null {
  const mapped = sceneMap[name];
  if (!mapped) return null;
  const lobbySeatCount = name === 'lobby-queue' ? 30 : /^lobby-(\d+)/u.exec(name)?.[1]
    ? Number(/^lobby-(\d+)/u.exec(name)![1])
    : name === 'throne-locked' ? 18 : 0;
  const lobbyQueuedCount = name === 'lobby-queue' ? 5 : 0;
  const audienceSeatCount = /^(?:question|reveal)-audience-(\d+)/u.exec(name)?.[1]
    ? Number(/^(?:question|reveal)-audience-(\d+)/u.exec(name)![1])
    : 30;
  const short = name === 'top10-short';
  const isFastestThroneMock = name.startsWith('fastest-throne-');
  const isFastestMock = name === 'fastest-a' || name === 'fastest-a-long' || name === 'fastest-b' || name === 'fastest-score-width' || isFastestThroneMock;
  const isQuestionTop3Mock = name.startsWith('top3-throne-');
  const isZeroScoreMock = name.includes('zero-score');
  const isScoreWidthMock = name === 'top10-score-width' || name === 'fastest-score-width';
  const emptyZeroScoreMock = name.endsWith('-zero-score-empty');
  const baseLeaderboard = isZeroScoreMock
    ? leaderboard.map((entry, index) => ({ ...entry, score: emptyZeroScoreMock || index >= 6 ? 0 : entry.score }))
    : isScoreWidthMock ? scoreWidthLeaderboard : leaderboard;
  const throneTie = name === 'throne-tie';
  const rankTie = throneTie || name === 'throne-tie-top10';
  const mockLeaderboard = rankTie
    ? baseLeaderboard.map((entry, index) => index < 2 ? { ...entry, rank: 1, tied: true, score: 1_500 } : entry)
    : baseLeaderboard;
  const holderEntry = name === 'throne-change' || name === 'throne-tie' || name === 'throne-tie-top10' ? leaderboard[1]! : leaderboard[0]!;
  const holder = {
    playerId: holderEntry.playerId,
    safeDisplayName: holderEntry.safeDisplayName,
    characterId: holderEntry.characterId!,
    score: rankTie || name === 'throne-change' ? 1_500 : holderEntry.score,
    streak: holderEntry.top1Streak ?? (name === 'throne-change' ? 2 : 3),
  };
  const questionIndex = name.endsWith('demo-006') ? 5 : name.startsWith('throne-locked') ? 2 : name === 'throne-held' || name === 'throne-change' ? 6 : name === 'throne-empty' ? 5 : 4;
  const defaultLockedThrone = mapped.scene === 'LOBBY' || questionIndex < 4;
  const throne: PublicThrone = name === 'throne-empty' || name.includes('-empty-') || name === 'reveal-throne-empty'
    ? { state: 'EMPTY', unlockAfterQuestion: 5 }
    : name === 'throne-locked' || name === 'throne-locked-question'
      ? { state: 'LOCKED', unlockAfterQuestion: 5 }
      : defaultLockedThrone
        ? { state: 'LOCKED', unlockAfterQuestion: 5 }
        : { state: 'HELD', unlockAfterQuestion: 5, holder };
  const question = ['prepare', 'reading', 'reading-longest', 'reading-demo-006', 'reading-grid-balance', 'question', 'question-long-name', 'question-longest', 'question-demo-006', 'question-long-answer', 'question-grid-balance', 'question-clamp-text', 'question-live-long', 'question-audience-7', 'question-audience-15', 'reveal', 'reveal-grid-balance', 'reveal-zero-score', 'reveal-clamp-text', 'reveal-live-long', 'fastest-a', 'fastest-a-long', 'fastest-b', 'fastest-score-width', 'paused', 'throne-locked-question', 'throne-held', 'throne-change', 'throne-empty', 'throne-tie-top10', 'reveal-throne-empty', 'reveal-throne-held'].includes(name) || isFastestThroneMock || isQuestionTop3Mock;
  const longestPrompt = 'Trong Free Fire, tên tiếng Anh của thể thức sinh tồn nơi nhiều người chơi chiến đấu trên đảo, tìm trang bị, theo dõi vòng bo đang thu hẹp và phối hợp với đồng đội để sống sót đến cuối trận là gì: Battle Royale?';
  const demo006Prompt = 'Trong Clash Squad, người chơi dùng khu vực mua sắm trong trận để chọn vũ khí và trang bị cho vòng đấu. Khu vực đó thường được gọi là gì?';
  const squadPrompt = 'Trong giao tiếp của trò chơi, từ “squad” thường chỉ điều gì khi người chơi cùng nhau tham gia một trận?';
  const longestAnswer = 'Một nhóm vật phẩm được sắp xếp trong hành trang';
  const clampPrompt = firstGraphemes(
    'Trong Free Fire, đội chơi cần phối hợp di chuyển, thu thập trang bị, theo dõi vùng an toàn và chọn thời điểm giao tranh hợp lý để tăng cơ hội sống sót đến cuối trận. '.repeat(4),
    220,
  );
  const clampAnswer = firstGraphemes(
    'Phối hợp với đồng đội để di chuyển an toàn, thu thập trang bị phù hợp và lựa chọn thời điểm giao tranh có lợi trong suốt trận đấu Free Fire. '.repeat(2),
    80,
  );
  const longestAnswerOptions = [
    { id: 'A' as const, text: 'Một nhóm đồng đội phối hợp trong trận' },
    { id: 'B' as const, text: 'Một nhóm khán giả cùng theo dõi trận đấu' },
    { id: 'C' as const, text: longestAnswer },
    { id: 'D' as const, text: 'Một nhóm nhân vật được hiển thị trong bộ sưu tập' },
  ];
  const balancedAnswerOptions = [
    { id: 'A' as const, text: 'Fluxo vô địch FFWS 2024 kết thúc với 75 điểm!' },
    { id: 'B' as const, text: 'Fluxo vô địch FFWS 2024 kết thúc với 86 điểm!' },
    { id: 'C' as const, text: 'Fluxo vô địch FFWS 2024 kết thúc với 103 điểm' },
    { id: 'D' as const, text: 'Fluxo vô địch FFWS 2024 kết thúc với 110 điểm' },
  ];
  const clampOptions = [
    { id: 'A' as const, text: 'Tách khỏi đội và giao tranh ngay khi vừa tiếp đất.' },
    { id: 'B' as const, text: clampAnswer },
    { id: 'C' as const, text: 'Chỉ thu thập trang bị mà không quan tâm đến vùng an toàn.' },
    { id: 'D' as const, text: 'Bỏ qua vùng an toàn để tiếp tục nhặt thêm trang bị.' },
  ];
  const optionsVisible = name !== 'prepare';
  const isReveal = name === 'reveal' || name === 'reveal-grid-balance' || name === 'reveal-zero-score' || name === 'reveal-clamp-text' || name === 'reveal-live-long' || name.startsWith('reveal-throne-') || isFastestMock || isQuestionTop3Mock || name === 'throne-change' || name === 'throne-tie-top10';
  const visibleLeaderboard = name === 'question-long-name' || name === 'top10-long-name'
    ? mockLeaderboard.map((entry, index) => index === 0
      ? { ...entry, safeDisplayName: name === 'top10-long-name' ? 'StormKingAlpha' : 'FFVN.Kelly · Nhà vô địch Bá Vương Đại Chiến' }
      : entry)
    : name === 'top10-xss'
      ? mockLeaderboard.map((entry, index) => index === 2
        ? { ...entry, safeDisplayName: '<script>window.__xss=1</script>' }
        : index === 3
          ? { ...entry, safeDisplayName: '<img src=x onerror="window.__xss=1">' }
          : entry)
      : mockLeaderboard;
  const changedHolderLeaderboard = visibleLeaderboard.map((entry, index) => index === 0
    ? { ...entry, rank: 2, score: 1_400 }
    : index === 1 ? { ...entry, rank: 1, score: 1_500, top1Streak: 2 } : entry);
  const sceneLeaderboard = name === 'throne-empty' ? [] : name === 'throne-change'
    ? [...changedHolderLeaderboard].sort((left, right) => left.rank - right.rank || right.score - left.score)
    : visibleLeaderboard;
  return {
    contractVersion: 1,
    sessionId: 'demo-session',
    stateVersion: 1,
    state: mapped.state,
    scene: mapped.scene,
    paused: name === 'paused',
    mode: 'MOCK',
    timer: {
      durationMs: name.startsWith('lobby') ? 30_000
        : name === 'prepare' ? 8_000
          : name === 'reading' || name === 'reading-longest' || name === 'reading-demo-006' ? 20_000
            : isReveal ? 9_000
              : name.startsWith('top10') ? 6_000
                : name === 'intermission' ? 30_000
                  : name === 'victory' || name === 'victory-tie' || name === 'victory-name-test' || name === 'victory-score-width' ? 10_000
                    : 20_000,
      remainingMs: name.startsWith('lobby') ? 30_000
        : name === 'prepare' ? 8_000
          : name === 'reading' || name === 'reading-longest' || name === 'reading-demo-006' ? 19_000
            : isReveal ? 9_000
              : name.startsWith('top10') ? 6_000
                : name === 'intermission' ? 30_000
                  : name === 'victory' || name === 'victory-tie' || name === 'victory-name-test' || name === 'victory-score-width' ? 10_000
                    : 16_000,
      running: name !== 'paused',
    },
    lobbyCountdown: name === 'lobby-30-countdown'
      ? { durationMs: 10_000, remainingMs: 10_000 }
      : name === 'lobby-30-countdown-5' ? { durationMs: 10_000, remainingMs: 5_000 }
      : name === 'lobby-30-countdown-3' ? { durationMs: 10_000, remainingMs: 3_000 } : null,
    round: { roundNumber: 1, questionIndex, questionCount: 15 },
    question: question ? {
      questionInstanceId: name.endsWith('demo-006') ? 'demo-question-6' : 'demo-question-5',
      index: questionIndex,
      prompt: name === 'question-live-long' || name === 'reveal-live-long'
        ? 'Trong Free Fire, từ nào thường xuất hiện trên kết quả khi người chơi hoặc đội giành chiến thắng Battle Royale?'
        : name === 'question-clamp-text' || name === 'reveal-clamp-text'
        ? clampPrompt
        : name === 'question-longest' || name === 'reading-longest'
        ? longestPrompt
        : name === 'question-demo-006' || name === 'reading-demo-006'
          ? demo006Prompt
        : name === 'question-long-answer'
          ? squadPrompt
          : 'Free Fire · Trong chế độ Clash Squad, mỗi đội có bao nhiêu người?',
      options: optionsVisible ? (name === 'reading-grid-balance' || name === 'question-grid-balance' || name === 'reveal-grid-balance' ? balancedAnswerOptions : name === 'question-clamp-text' || name === 'reveal-clamp-text' ? clampOptions : name === 'question-long-answer' ? longestAnswerOptions : options) : [],
      optionsVisible,
      isDemo: true,
    } : null,
    answerCount: name === 'prepare' || name === 'reading' || name === 'reading-demo-006' ? 0 : 42,
    participantCount: short ? 3 : name.startsWith('question-audience-') ? audienceSeatCount : 57,
    fastestCorrectAnswer: isFastestMock ? {
      questionInstanceId: 'demo-question-5',
      publicPlayerId: leaderboard[1]!.playerId,
      seatId: mockAudience(true).seats.find((seat) => seat.occupant?.safeDisplayName === 'StormKing')?.slotId ?? null,
      safeDisplayName: isFastestThroneMock
        ? name.includes('-1-') ? 'Ấ' : name.includes('-12-') ? 'ĐỗNguyễn⚡Tốc' : 'Đỗ_Nguyễn⚡TốcĐộ_2026🔥ABC'
        : name === 'fastest-a-long' ? 'StormKingChampion123456' : 'StormKing',
      responseMs: name === 'fastest-a-long' ? 12_300 : 1_240,
    } : null,
    questionTop3: isQuestionTop3Mock ? questionTop3ForMock(name) : null,
    stageTop3: null,
    reveal: isReveal ? {
      questionInstanceId: 'demo-question-5',
      correctOptionId: 'B',
      optionCounts: { A: 5, B: 19, C: 12, D: 6 },
      explanation: 'DEMO Free Fire: chế độ Clash Squad có 4 người trong mỗi đội.',
    } : null,
    leaderboard: question
      ? { kind: 'COMPACT', entries: sceneLeaderboard.slice(0, 10) }
      : ['top10', 'top10-zero-score', 'top10-zero-score-empty', 'top10-short', 'top10-long-name', 'top10-score-width', 'top10-xss', 'round-winner', 'round-winner-long-name', 'round-winner-tie', 'victory', 'victory-tie', 'victory-zero-score', 'victory-zero-score-empty'].includes(name)
        ? { kind: name === 'top10' || name === 'top10-short' || name === 'top10-long-name' || name === 'top10-score-width' || name === 'top10-xss' ? 'FULL' : 'COMPACT', entries: short ? visibleLeaderboard.slice(0, 3) : visibleLeaderboard.slice(0, name.startsWith('round-winner') ? 3 : 10) }
        : null,
    podium: name === 'victory-name-test'
      ? victoryNameTestPodium()
      : name === 'victory-score-width'
        ? scoreWidthPodium()
      : name === 'victory-zero-score' || name === 'victory-zero-score-empty'
        ? zeroScorePodium(emptyZeroScoreMock)
      : name === 'round-winner-long-name'
        ? roundWinnerLongNamePodium()
      : name === 'throne-tie'
        ? throneTiePodium()
      : name === 'victory' || name === 'victory-tie' || name === 'round-winner' || name === 'round-winner-tie'
        ? podium(name === 'victory-tie' || name === 'round-winner-tie')
        : null,
    connection: name === 'connection-lost' ? 'BLOCKED' : 'CONNECTED',
    mc: {
      state: mcStateOverride ?? (name === 'prepare' || name === 'reading' || name === 'reading-longest' || name === 'reading-demo-006' ? 'ask' : isReveal ? 'react' : 'idle'),
      bubble: isReveal
        ? 'Chính xác! Đáp án B. Cùng xem bảng xếp hạng nhé!'
        : name.startsWith('lobby')
          ? 'Comment Free Fire để giành ghế ngồi nhé!'
        : name === 'reading' || name === 'reading-longest' || name === 'reading-demo-006'
          ? 'Cùng nghe câu hỏi và bốn đáp án nhé!'
        : name === 'prepare'
          ? 'Sẵn sàng nhé! Câu hỏi Free Fire sắp bắt đầu.'
          : 'Trả lời bằng cách\ncomment A, B, C hoặc D\nđể tham gia ngay!',
    },
    audience: mapped.scene === 'LOBBY'
      ? mockLobbyAudience(lobbySeatCount, 30, lobbyQueuedCount)
      : ['prepare', 'reading', 'reading-longest', 'reading-demo-006', 'reading-grid-balance', 'question', 'question-long-name', 'question-longest', 'question-demo-006', 'question-long-answer', 'question-grid-balance', 'question-clamp-text', 'question-live-long', 'question-audience-7', 'question-audience-15', 'reveal', 'reveal-grid-balance', 'reveal-zero-score', 'reveal-clamp-text', 'reveal-live-long', 'fastest-a', 'fastest-a-long', 'fastest-b', 'fastest-score-width', 'paused', 'throne-locked-question', 'throne-held', 'throne-change', 'throne-empty', 'throne-tie-top10', 'reveal-throne-empty', 'reveal-throne-held'].includes(name) || isFastestThroneMock || isQuestionTop3Mock
        ? mockAudience(isReveal, audienceSeatCount, name === 'throne-held' || name === 'throne-change' || name === 'throne-tie-top10' || name === 'reveal-throne-held' || name.includes('-held-') ? holder.safeDisplayName : undefined, 30) : null,
    throne,
    safeZone: INITIAL_TEST_SAFE_ZONE,
  } as SnapshotWithThrone;
}

export const MOCK_SCENES = Object.keys(sceneMap).filter((name) => name !== 'lobby-30' && name !== 'lobby-30-countdown-3');
