import type { CinemaMediaJob, CinemaMediaRecord, CinemaPoll, CinemaPollDisplay, McChatQueueItem, McChatPreset, McDirectorState } from '@quiz/contracts';

export type P3LoadLevel = 'ok' | 'warn' | 'bad';
export type P3PollDraft = {
  title: string;
  subtitle: string;
  options: string[];
  durationSec: 60;
  display: CinemaPollDisplay;
  allowChange: boolean;
};
export type P3CinemaFileFixtureJob = Omit<CinemaMediaJob, 'source'> & { source: 'FILE' };
export type P3CinemaJobView = CinemaMediaJob | P3CinemaFileFixtureJob;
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
  scene: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  load: P3LoadScenario;
  linkUrl?: string;
  linkError?: string;
  media: CinemaMediaRecord[];
  jobs: P3CinemaJobView[];
  mc: McDirectorState;
  mcPresets: McChatPreset[];
  mcQueue: McChatQueueItem[];
  poll: CinemaPoll;
  pollDraft: P3PollDraft;
  softBlockInitiallyOpen: boolean;
};

const media: CinemaMediaRecord[] = [
  { id: 'p3-file-awards', label: 'Mở màn FFA Awards', kind: 'LOCAL', usage: 'PLAYBACK', remoteId: null, fileName: 'mo-man-ffa-awards.mp4', mimeType: 'video/mp4', sizeBytes: 86_000_000, durationMs: 192_000, videoCodec: 'H.264', audioCodec: 'AAC', warning: null, source: 'FILE' },
  { id: 'p3-link-kol', label: 'Vinh danh KOL 2026', kind: 'LOCAL', usage: 'PLAYBACK', remoteId: null, fileName: 'vinh-danh-kol-2026.mp4', mimeType: 'video/mp4', sizeBytes: 240_000_000, durationMs: 520_000, videoCodec: 'H.264', audioCodec: 'AAC', warning: null, source: 'LINK' },
  { id: 'p3-file-backstage', label: 'Hậu trường ngày 1', kind: 'LOCAL', usage: 'PLAYBACK', remoteId: null, fileName: 'hau-truong-ngay-1.webm', mimeType: 'video/webm', sizeBytes: 128_000_000, durationMs: 305_000, videoCodec: 'VP9', audioCodec: 'Opus', warning: null, source: 'FILE' },
];
const remoteMedia: CinemaMediaRecord[] = [
  { id: 'p3-youtube-highlight', label: 'YouTube · abcdefghijk', kind: 'YOUTUBE', usage: 'PLAYBACK', remoteId: 'abcdefghijk', isLive: false, fileName: null, mimeType: null, sizeBytes: 0, durationMs: null, videoCodec: null, audioCodec: null, warning: null, source: 'LINK' },
  { id: 'p3-drive-highlight', label: 'Google Drive · drive_file_012345', kind: 'DRIVE', usage: 'PLAYBACK', remoteId: 'drive_file_012345', fileName: null, mimeType: null, sizeBytes: 0, durationMs: null, videoCodec: null, audioCodec: null, warning: null, source: 'LINK' },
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

function pollResult(state: 'OPEN' | 'RESULT', now: number): CinemaPoll {
  const options: Extract<CinemaPoll, { state: 'RESULT' }>['options'] = [
    { index: 1, label: 'AS Mobile', votes: 400, percent: 40 },
    { index: 2, label: 'Bác Gấu', votes: 250, percent: 25 },
    { index: 3, label: 'Cô Ngân', votes: 150, percent: 15 },
    { index: 4, label: 'Gao Bạc', votes: 100, percent: 10 },
  ];
  if (state === 'OPEN') return {
    state, questionId: 'p3-poll-kol', title: 'Bạn là fan của KOL nào?', subtitle: 'Bình luận số thứ tự hoặc tên',
    options: options.map(({ index, label }) => ({ index, label })), openedAtMs: now - 18_000, closesAtMs: now + 42_000,
    display: 'FULL', tally: { options: options.map(({ index, votes, percent }) => ({ index, votes, percent })), validVotes: 900, otherCount: 100, otherPercent: 10 },
  };
  return {
    state, questionId: 'p3-poll-kol', title: 'Bạn là fan của KOL nào?',
    options, validVotes: 900, otherCount: 100, otherPercent: 10, closedAtMs: Date.parse('2026-12-06T21:42:10+07:00'),
  };
}

export function p3CinemaFixture(scene: 1 | 2 | 3 | 4 | 5 | 6 | 7, now = Date.now()): P3CinemaFixture {
  const busy = scene === 2;
  const failed = scene === 3;
  const scheduled = scene === 4;
  const downloads = scene === 5;
  const highLoad = scene === 6;
  const fullMcQueue = scene === 7;
  const warn = busy || scheduled || highLoad;
  const openPoll: CinemaPoll = {
    state: 'OPEN', questionId: 'p3-poll-kol', title: 'Bạn là fan của KOL nào?', subtitle: 'Bình luận số thứ tự hoặc tên',
    options: Array.from({ length: 6 }, (_, index) => ({ index: index + 1, label: (`Phương án khán giả số ${index + 1}`).padEnd(30, '·') })),
    openedAtMs: now - 18_000, closesAtMs: now + 42_000, display: 'FULL',
    tally: { options: Array.from({ length: 6 }, (_, index) => ({ index: index + 1, votes: (index + 1) * 17, percent: (index + 1) * 5 })), validVotes: 357, otherCount: 9, otherPercent: 3 },
  };
  const jobs = busy || downloads ? [
    { id: 'p3-link-download', source: 'LINK' as const, label: 'trailer-ffa-awards.mp4', fileName: 'trailer-ffa-awards.mp4', state: 'DOWNLOADING' as const, receivedBytes: 412_000_000, totalBytes: 890_000_000, error: null, createdAtMs: now - 8_000 },
    { id: 'p3-file-upload', source: 'FILE' as const, label: 'hau-truong-ngay-2.mp4', fileName: 'hau-truong-ngay-2.mp4', state: 'DOWNLOADING' as const, receivedBytes: 1_200_000_000, totalBytes: 1_500_000_000, error: null, createdAtMs: now - 5_000 },
  ] : failed ? [
    { id: 'p3-link-failed', source: 'LINK' as const, label: 'video-highlight.mp4', fileName: 'video-highlight.mp4', state: 'FAILED' as const, receivedBytes: 320_000_000, totalBytes: 840_000_000, error: 'Mất kết nối ở 38%. Bấm Thử lại.', createdAtMs: now - 20_000 },
  ] : [];
  return {
    scene,
    load: highLoad ? { ...p3LoadScenario('bad'), activeLevel: 'L2', appliedLevel: 'L2' } : p3LoadScenario(warn ? 'warn' : 'ok'),
    ...(failed ? { linkUrl: 'https://www.youtube.com/watch?v=abc', linkError: 'Link phải trỏ thẳng tới file .mp4 hoặc .webm. Link trang YouTube/TikTok chưa hỗ trợ.' } : {}),
    media: scene === 5
      ? [media[0]!, ...remoteMedia].map((item) => ({ ...item }))
      : media.map((item) => ({ ...item })),
    jobs,
    mc: { visible: busy || fullMcQueue, mode: 'AUTO', text: scene === 1 ? 'Cả nhà thả tim để có ghế VIP nhé!' : busy ? 'Bình chọn đã mở, bình luận tên KOL nhé!' : fullMcQueue ? 'Hàng chờ MC đã có năm câu.' : null, pose: busy || fullMcQueue ? 'SPEAKING' : 'IDLE', cueId: busy || fullMcQueue ? 'p3-speaking' : null, autoHideAfterMs: 4_000 },
    mcPresets: [
      { id: '00000000-0000-4000-8000-000000000001', text: 'Chào mừng cả nhà!' },
      { id: '00000000-0000-4000-8000-000000000002', text: 'Thả tim để có ghế nhé' },
      { id: '00000000-0000-4000-8000-000000000003', text: 'Sắp chiếu video tiếp' },
    ],
    mcQueue: busy || fullMcQueue ? Array.from({ length: fullMcQueue ? 5 : 2 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 17).padStart(12, '0')}`,
      text: index === 0 ? 'Bình chọn đã mở, bình luận tên KOL nhé!' : `Cảm ơn khán giả ${index} đã thả tim!`,
      speak: index === 0, status: index === 0 ? 'PLAYING' as const : 'QUEUED' as const,
      createdAtMs: now - (12_000 - index * 2_000), updatedAtMs: now - (1_000 + index * 1_000),
    })) : [],
    poll: busy ? openPoll : failed ? pollResult('RESULT', now) : { state: 'IDLE' },
    pollDraft: { title: 'Bạn là fan của KOL nào?', subtitle: 'Bình luận số thứ tự hoặc tên', options: ['AS Mobile', 'Bác Gấu', 'Cô Ngân', 'Gao Bạc'], durationSec: 60, display: 'FULL', allowChange: false },
    softBlockInitiallyOpen: scene === 4,
  };
}
