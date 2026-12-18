import type { LoadBoardSnapshot, LoadLevel } from '@quiz/contracts';
import type { LoadBoardView, LoadMetricView } from './loadTypes';

// L1 begins at p99 > 50 ms or write-queue lag > 2 s (PLAN-loi-chung-quiz-cinema.md §4).
const L1_EVENT_LOOP_P99_MS = 50;
const L1_COMMENT_QUEUE_LAG_MS = 2_000;
const EARLY_WARNING_RATIO = 0.7;
const TRAFFIC_METRIC_IDS = new Set<string>([
  'commentsPerSec', 'likesPerSec', 'commentsPerSecond', 'likesPerSecond',
]);
const POLL_SOFT_BLOCK_COMMENTS_PER_SEC = 20;
const POLL_SOFT_BLOCK_LIKES_PER_SEC = 200;

type MetricField = 'viewers' | 'commentsPerSec' | 'likesPerSec' | 'eventLoopP99Ms' | 'commentQueueLagMs' | 'rssMb';

const METRICS: Array<{ id: MetricField; label: string; unit: string }> = [
  { id: 'viewers', label: 'Người xem', unit: '' },
  { id: 'commentsPerSec', label: 'Bình luận/giây', unit: '' },
  { id: 'likesPerSec', label: 'Tim/giây', unit: '' },
  { id: 'eventLoopP99Ms', label: 'Event-loop p99', unit: 'ms' },
  { id: 'commentQueueLagMs', label: 'Trễ hàng đợi ghi', unit: 'ms' },
  { id: 'rssMb', label: 'RAM', unit: 'MB' },
];

function toUiLevel(level: LoadLevel, snapshot: LoadBoardSnapshot): LoadBoardView['level'] {
  if (level !== 'L0') return 'bad';
  const warningEventLoop = snapshot.eventLoopP99Ms !== null
    && snapshot.eventLoopP99Ms >= L1_EVENT_LOOP_P99_MS * EARLY_WARNING_RATIO;
  const warningQueue = snapshot.commentQueueLagMs !== null
    && snapshot.commentQueueLagMs >= L1_COMMENT_QUEUE_LAG_MS * EARLY_WARNING_RATIO;
  return warningEventLoop || warningQueue ? 'warn' : 'ok';
}

function adviceFor(level: LoadBoardView['level'], appliedLevel: LoadLevel): string | null {
  if (level === 'warn') return 'Hạn chế mở câu hỏi khảo sát, cân nhắc giảm tương tác.';
  if (level !== 'bad') return null;
  switch (appliedLevel) {
    case 'L1': return 'L1 đang giãn xếp ghế, đưa tim mới vào hàng chờ và tạm dừng gán chibi mới. Hạn chế tương tác thêm.';
    case 'L2': return 'L2 đang đóng băng ghế, bỏ qua tim mới ngoài danh sách và giảm ghi lịch sử bình luận. Hạn chế tương tác thêm.';
    case 'L3': return 'L3 chỉ giữ video, MC, giọng và đếm phiếu câu hỏi đang mở; tim và bình luận ngoài câu hỏi đang bị bỏ qua.';
    case 'L0': return 'Hệ thống chưa bật bậc giảm tải; hạn chế tương tác thêm và kiểm tra số đo.';
  }
}

export function mapLoadBoardSnapshot(snapshot: LoadBoardSnapshot): LoadBoardView {
  const level = toUiLevel(snapshot.level, snapshot);
  const metrics: LoadMetricView[] = METRICS.map(({ id, label, unit }) => ({
    id,
    label,
    value: snapshot[id],
    unit,
    points: snapshot.history.flatMap((point) => {
      const value = point[id];
      return value === null ? [] : [value];
    }),
    level,
  }));
  const activeLevel = snapshot.forcedLevel && snapshot.forcedLevel !== 'L0' ? snapshot.forcedLevel : 'AUTO';
  return {
    level,
    activeLevel,
    appliedLevel: snapshot.level,
    source: 'live',
    metrics,
    advice: adviceFor(level, snapshot.level),
  };
}

/** Only interrupt opening a poll for a hard limit or a warning with measurable interaction traffic. */
export function shouldShowPollSoftBlock(view: LoadBoardView | null): boolean {
  if (!view || view.level === 'ok') return false;
  if (view.level === 'bad') return true;
  const commentsPerSec = view.metrics.find((metric) =>
    metric.id === 'commentsPerSec' || metric.id === 'commentsPerSecond')?.value;
  const likesPerSec = view.metrics.find((metric) =>
    metric.id === 'likesPerSec' || metric.id === 'likesPerSecond')?.value;
  return (commentsPerSec !== null && commentsPerSec !== undefined && commentsPerSec >= POLL_SOFT_BLOCK_COMMENTS_PER_SEC)
    || (likesPerSec !== null && likesPerSec !== undefined && likesPerSec >= POLL_SOFT_BLOCK_LIKES_PER_SEC);
}
