import type { CinemaMediaRecord, McChatQueueItem, McChatPreset } from '@quiz/contracts';

export type P3LoadLevel = 'ok' | 'warn' | 'bad';
export type P3McMode = 'AUTO' | 'MANUAL_SHOW' | 'MANUAL_HIDE';
export type P3PollDisplay = 'FULL' | 'COMPACT';
export type P3PollOption = { index: number; label: string; votes?: number; percent?: number };
export type P3Poll =
  | { state: 'IDLE' }
  | {
      state: 'OPEN'; questionId: string; title: string; subtitle: string | null; options: P3PollOption[];
      openedAtMs: number; closesAtMs: number; display: P3PollDisplay;
      tally: { options: Array<Required<P3PollOption>>; validVotes: number; otherCount: number; otherPercent: number };
    }
  | {
      state: 'RESULT'; questionId: string; title: string; subtitle: string | null;
      options: Array<Required<P3PollOption>>; validVotes: number; otherCount: number; otherPercent: number;
      closedAtMs: number; display: P3PollDisplay;
    };
export type P3PollDraft = {
  title: string;
  subtitle: string;
  options: string[];
  durationSec: 60;
  display: P3PollDisplay;
  allowChange: boolean;
};
export type P3McDirector = {
  visible: boolean;
  mode: P3McMode;
  text: string | null;
  pose: string;
  cueId: string | null;
  autoHideAfterMs: number;
};
export type P3CinemaMediaJob = {
  id: string;
  source: 'LINK';
  label: string;
  fileName: string;
  state: 'QUEUED' | 'DOWNLOADING' | 'PROBING' | 'FAILED';
  receivedBytes: number;
  totalBytes: number | null;
  error: string | null;
  createdAtMs: number;
};
export type P3CinemaFileFixtureJob = Omit<P3CinemaMediaJob, 'source'> & { source: 'FILE' };
export type P3CinemaJobView = P3CinemaMediaJob | P3CinemaFileFixtureJob;
export type P3LoadMetric = {
  id: 'viewers' | 'commentsPerSecond' | 'likesPerSecond' | 'processingP99Ms' | 'writeQueueSeconds' | 'ramMb';
  label: string;
  value: number;
  unit: string;
  points: number[];
  level: 'ok' | 'warn' | 'bad';
};
export type P3LoadScenario = {
  level: P3LoadLevel;
  activeLevel: 'AUTO' | 'L1' | 'L2' | 'L3';
  appliedLevel?: 'L1' | 'L2' | 'L3';
  source: 'mock' | 'live';
  metrics: P3LoadMetric[];
};
export type P3CinemaFixture = {
  scene: 1 | 2 | 3 | 4;
  load: P3LoadScenario;
  linkUrl?: string;
  linkError?: string;
  media: CinemaMediaRecord[];
  jobs: P3CinemaJobView[];
  mc: P3McDirector;
  mcPresets: McChatPreset[];
  mcQueue: McChatQueueItem[];
  poll: P3Poll;
  pollDraft: P3PollDraft;
  softBlockInitiallyOpen: boolean;
};

const media: CinemaMediaRecord[] = [
  { id: 'p3-file-awards', label: 'Mở màn FFA Awards', fileName: 'mo-man-ffa-awards.mp4', mimeType: 'video/mp4', sizeBytes: 86_000_000, durationMs: 192_000, videoCodec: 'H.264', audioCodec: 'AAC', warning: null },
  { id: 'p3-link-kol', label: 'Vinh danh KOL 2026', fileName: 'vinh-danh-kol-2026.mp4', mimeType: 'video/mp4', sizeBytes: 240_000_000, durationMs: 520_000, videoCodec: 'H.264', audioCodec: 'AAC', warning: null },
  { id: 'p3-file-backstage', label: 'Hậu trường ngày 1', fileName: 'hau-truong-ngay-1.webm', mimeType: 'video/webm', sizeBytes: 128_000_000, durationMs: 305_000, videoCodec: 'VP9', audioCodec: 'Opus', warning: null },
];
const rows: Array<Pick<P3LoadMetric, 'id' | 'label' | 'unit'>> = [
  { id: 'viewers', label: 'Người xem', unit: '' },
  { id: 'commentsPerSecond', label: 'Bình luận/giây', unit: '' },
  { id: 'likesPerSecond', label: 'Tim/giây', unit: '' },
  { id: 'processingP99Ms', label: 'Trễ xử lý p99', unit: 'ms' },
  { id: 'writeQueueSeconds', label: 'Hàng đợi ghi', unit: 's' },
  { id: 'ramMb', label: 'RAM', unit: 'MB' },
];
const series: Record<P3LoadLevel, Array<{ value: number; points: number[]; level: P3LoadMetric['level'] }>> = {
  ok: [
    { value: 3420, points: [3, 4, 4, 5, 5, 6, 6, 7], level: 'ok' },
    { value: 42, points: [2, 3, 5, 4, 3, 4, 5, 4], level: 'ok' },
    { value: 310, points: [3, 4, 3, 5, 4, 4, 6, 5], level: 'ok' },
    { value: 14, points: [2, 2, 3, 2, 2, 3, 2, 2], level: 'ok' },
    { value: 0.1, points: [1, 1, 1, 2, 1, 1, 1, 1], level: 'ok' },
    { value: 380, points: [3, 3, 3, 3, 4, 4, 4, 4], level: 'ok' },
  ],
  warn: [
    { value: 14860, points: [3, 4, 5, 6, 7, 8, 9, 10], level: 'ok' },
    { value: 920, points: [2, 3, 4, 6, 7, 8, 9, 10], level: 'warn' },
    { value: 4100, points: [3, 4, 5, 5, 6, 7, 8, 9], level: 'ok' },
    { value: 38, points: [2, 3, 3, 4, 5, 6, 7, 8], level: 'warn' },
    { value: 0.9, points: [1, 1, 2, 2, 3, 3, 4, 4], level: 'ok' },
    { value: 610, points: [3, 4, 4, 5, 5, 6, 6, 6], level: 'ok' },
  ],
  bad: [
    { value: 24300, points: [5, 6, 7, 8, 8, 9, 9, 10], level: 'ok' },
    { value: 1850, points: [4, 5, 6, 7, 8, 9, 9, 10], level: 'bad' },
    { value: 7900, points: [4, 5, 6, 7, 8, 8, 9, 10], level: 'ok' },
    { value: 57, points: [3, 4, 5, 6, 7, 8, 9, 10], level: 'bad' },
    { value: 2.4, points: [2, 3, 4, 5, 6, 7, 8, 9], level: 'bad' },
    { value: 820, points: [4, 5, 5, 6, 6, 7, 7, 8], level: 'ok' },
  ],
};

export function p3LoadScenario(level: P3LoadLevel): P3LoadScenario {
  return {
    level,
    activeLevel: 'AUTO',
    ...(level === 'bad' ? { appliedLevel: 'L1' as const } : {}),
    source: 'mock',
    metrics: rows.map((row, index) => ({ ...row, ...series[level][index]!, points: resample(series[level][index]!.points, 300) })),
  };
}

function resample(points: number[], count: number): number[] {
  if (points.length < 2) return Array.from({ length: count }, () => points[0] ?? 0);
  return Array.from({ length: count }, (_, index) => {
    const position = index * (points.length - 1) / (count - 1);
    const left = Math.floor(position);
    const right = Math.min(points.length - 1, left + 1);
    const fraction = position - left;
    return points[left]! + (points[right]! - points[left]!) * fraction;
  });
}

function pollResult(state: 'OPEN' | 'RESULT', now: number): P3Poll {
  const options: Array<Required<P3PollOption>> = [
    { index: 1, label: 'AS Mobile', votes: 400, percent: 40 },
    { index: 2, label: 'Bác Gấu', votes: 250, percent: 25 },
    { index: 3, label: 'Cô Ngân', votes: 150, percent: 15 },
    { index: 4, label: 'Gao Bạc', votes: 100, percent: 10 },
  ];
  if (state === 'OPEN') return {
    state, questionId: 'p3-poll-kol', title: 'Bạn là fan của KOL nào?', subtitle: 'Bình luận tên KOL bạn yêu thích',
    options: options.map(({ index, label }) => ({ index, label })), openedAtMs: now - 18_000, closesAtMs: now + 42_000,
    display: 'FULL', tally: { options, validVotes: 900, otherCount: 100, otherPercent: 10 },
  };
  return {
    state, questionId: 'p3-poll-kol', title: 'Bạn là fan của KOL nào?', subtitle: 'Bình luận tên KOL bạn yêu thích',
    options, validVotes: 900, otherCount: 100, otherPercent: 10, closedAtMs: Date.parse('2026-12-06T21:42:10+07:00'), display: 'FULL',
  };
}

export function p3CinemaFixture(scene: 1 | 2 | 3 | 4, now = Date.now()): P3CinemaFixture {
  const busy = scene === 2;
  const failed = scene === 3;
  const warn = scene === 2 || scene === 4;
  return {
    scene,
    load: p3LoadScenario(warn ? 'warn' : 'ok'),
    ...(failed ? { linkUrl: 'https://www.youtube.com/watch?v=abc', linkError: 'Link phải trỏ thẳng tới file .mp4 hoặc .webm. Link trang YouTube/TikTok chưa hỗ trợ.' } : {}),
    media: media.map((item) => ({ ...item })),
    jobs: busy ? [
      { id: 'p3-link-download', source: 'LINK', label: 'trailer-ffa-awards.mp4', fileName: 'trailer-ffa-awards.mp4', state: 'DOWNLOADING', receivedBytes: 412_000_000, totalBytes: 890_000_000, error: null, createdAtMs: now - 8_000 },
      { id: 'p3-file-upload', source: 'FILE', label: 'hau-truong-ngay-2.mp4', fileName: 'hau-truong-ngay-2.mp4', state: 'DOWNLOADING', receivedBytes: 1_200_000_000, totalBytes: 1_500_000_000, error: null, createdAtMs: now - 5_000 },
    ] : failed ? [
      { id: 'p3-link-failed', source: 'LINK', label: 'video-highlight.mp4', fileName: 'video-highlight.mp4', state: 'FAILED', receivedBytes: 320_000_000, totalBytes: 840_000_000, error: 'Mất kết nối ở 38%. Bấm Thử lại.', createdAtMs: now - 20_000 },
    ] : [],
    mc: { visible: busy, mode: 'AUTO', text: scene === 1 ? 'Cả nhà thả tim để có ghế VIP nhé!' : busy ? 'Bình chọn đã mở, bình luận tên KOL nhé!' : null, pose: busy ? 'SPEAKING' : 'IDLE', cueId: busy ? 'p3-speaking' : null, autoHideAfterMs: 4_000 },
    mcPresets: [
      { id: '00000000-0000-4000-8000-000000000001', text: 'Chào mừng cả nhà!' },
      { id: '00000000-0000-4000-8000-000000000002', text: 'Thả tim để có ghế nhé' },
      { id: '00000000-0000-4000-8000-000000000003', text: 'Sắp chiếu video tiếp' },
    ],
    mcQueue: busy ? [
      { id: '00000000-0000-4000-8000-000000000011', text: 'Bình chọn đã mở, bình luận tên KOL nhé!', speak: true, status: 'PLAYING', createdAtMs: now - 12_000, updatedAtMs: now - 1_000 },
      { id: '00000000-0000-4000-8000-000000000012', text: 'Cảm ơn Gà Chiên đã thả tim!', speak: false, status: 'QUEUED', createdAtMs: now - 4_000, updatedAtMs: now - 4_000 },
    ] : [],
    poll: busy ? pollResult('OPEN', now) : failed ? pollResult('RESULT', now) : { state: 'IDLE' },
    pollDraft: { title: 'Bạn là fan của KOL nào?', subtitle: 'Bình luận tên KOL bạn yêu thích', options: ['AS Mobile', 'Bác Gấu', 'Cô Ngân', 'Gao Bạc'], durationSec: 60, display: 'FULL', allowChange: false },
    softBlockInitiallyOpen: scene === 4,
  };
}
