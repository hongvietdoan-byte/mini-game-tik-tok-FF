import type { LoadBoardView, LoadMetricView } from './loadTypes';
import './loadBoard.css';

const TONES = { ok: '#8a8473', warn: '#e2b04f', bad: '#ff8f78' } as const;

export function formatLoadValue(value: number | null) {
  return value === null ? '—' : value.toLocaleString('vi-VN', { maximumFractionDigits: 1 });
}

function Sparkline({ metric }: { metric: LoadMetricView }) {
  const points = metric.points.length ? metric.points : [0, 0];
  const max = Math.max(...points);
  const min = Math.min(...points);
  const denominator = Math.max(1, max - min);
  const coords = points.map((value, index) => `${(index / Math.max(1, points.length - 1)) * 100},${26 - ((value - min) / denominator) * 22}`).join(' ');
  return <svg viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true" data-points={points.length}>
    <polyline points={coords} fill="none" stroke={TONES[metric.level]} strokeWidth="2" vectorEffect="non-scaling-stroke" />
  </svg>;
}

export function LoadMetricCards({ metrics }: { metrics: LoadMetricView[] }) {
  return <div className="load-board-metrics">
    {metrics.map((metric) => <div className={`load-board-metric ${metric.level}`} key={metric.id} data-testid={`load-metric-${metric.id}`}>
      <span>{metric.label}</span>
      <b>{formatLoadValue(metric.value)}{metric.unit && <small>{metric.unit}</small>}</b>
      <Sparkline metric={metric} />
    </div>)}
  </div>;
}

const LOAD_LABELS: Record<LoadBoardView['level'], string> = {
  ok: 'AN TOÀN',
  warn: 'CẢNH BÁO SỚM',
  bad: 'TẢI CAO',
};

const LOAD_ADVICE: Record<Exclude<LoadBoardView['level'], 'ok'>, string> = {
  warn: 'Hạn chế mở câu hỏi khảo sát, cân nhắc giảm tương tác.',
  bad: 'Đang giảm tải. Tạm hạn chế tương tác thêm.',
};

export function LoadBoard({ view, variant = 'cinema' }: { view: LoadBoardView | null; variant?: 'cinema' | 'quiz' }) {
  if (!view) {
    return variant === 'cinema'
      ? <div className="load-board-empty" data-testid="load-board-empty">Chưa có số liệu đo tải</div>
      : null;
  }

  const forceLevel = (_level: LoadBoardView['activeLevel']) => {
    // P5
  };
  const appliedLevel = view.appliedLevel ?? view.activeLevel;
  const title = view.source === 'live'
    ? `${view.appliedLevel ?? 'L0'} · ${LOAD_LABELS[view.level]}`
    : view.level === 'bad' ? `${appliedLevel} · ${LOAD_LABELS.bad}` : LOAD_LABELS[view.level];
  const advice = view.advice ?? (view.level === 'ok' ? null : LOAD_ADVICE[view.level]);
  const head = <div className="load-board-head">
    <div><span className="eyebrow">TẢI HỆ THỐNG · 5 PHÚT GẦN NHẤT</span><h2>Đo tải</h2></div>
    <div className="load-board-side">
      <span className="load-board-label">Bậc giảm tải</span>
      <div className="load-board-seg" role="group" aria-label="Bậc giảm tải">
        {(['AUTO', 'L1', 'L2', 'L3'] as const).map((level) => <button type="button" key={level} aria-pressed={view.activeLevel === level}
          disabled={view.source !== 'live'} onClick={() => forceLevel(level)} title={view.source !== 'live' ? 'Chỉ bật khi nhận dữ liệu tải thật.' : undefined}>
          {level === 'AUTO' ? 'Tự động' : level}
        </button>)}
      </div>
      <span className={`load-board-pill ${view.level}`} data-testid="load-board-status"><i />{title}</span>
    </div>
  </div>;

  return <section className={`panel load-board ${variant === 'quiz' ? 'quiz-load' : 'cinema-load'} load-${view.level}`} data-p3="load" data-testid="load-board" data-source={view.source}>
    {head}
    <LoadMetricCards metrics={view.metrics} />
    {advice && <div className={`load-board-advice ${view.level}`} data-testid="load-board-advice">{advice}</div>}
  </section>;
}
