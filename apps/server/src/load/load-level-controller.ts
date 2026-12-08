import type { LoadLevel } from '@quiz/contracts';

const LEVELS: readonly LoadLevel[] = ['L0', 'L1', 'L2', 'L3'];
const L1_P99_MS = 50;
const L1_QUEUE_LAG_MS = 2_000;
const L1_P99_WINDOW_MS = 30_000;
const L2_P99_MS = 80;
const L2_QUEUE_LAG_MS = 5_000;
const L3_LOOP_MS = 200;
const L3_LOOP_REPEATS = 2;
const RECOVERY_STABLE_MS = 60_000;
export const DEFAULT_LOAD_L3_RSS_THRESHOLD_MB = 1_024;

export type LoadLevelMetrics = {
  eventLoopP99Ms: number | null;
  eventLoopMaxMs: number | null;
  eventLoopWindowMs: number;
  commentQueueLagMs: number | null;
  rssMb: number;
};

export type LoadLevelState = { level: LoadLevel; forcedLevel: LoadLevel | null };

/** Hysteretic server-side load controller. It is safe to sample once per second. */
export class LoadLevelController {
  private autoLevel: LoadLevel = 'L0';
  private forcedLevel: LoadLevel | null = null;
  private severeLoopSamples = 0;
  private recoverySinceMs: number | null = null;

  constructor(private readonly rssThresholdMb = DEFAULT_LOAD_L3_RSS_THRESHOLD_MB) {
    if (!Number.isFinite(rssThresholdMb) || rssThresholdMb <= 0)
      throw new Error('Ngưỡng RSS L3 phải là số dương hữu hạn.');
  }

  state(): LoadLevelState {
    const automatic = LEVELS.indexOf(this.autoLevel);
    const forced = this.forcedLevel === null ? -1 : LEVELS.indexOf(this.forcedLevel);
    return { level: forced > automatic ? this.forcedLevel! : this.autoLevel, forcedLevel: this.forcedLevel };
  }

  setForcedLevel(level: LoadLevel | null): LoadLevelState {
    this.forcedLevel = level;
    this.recoverySinceMs = null;
    return this.state();
  }

  sample(metrics: LoadLevelMetrics, nowMs: number): LoadLevelState {
    const p99 = finiteNonNegative(metrics.eventLoopP99Ms);
    const loopMax = finiteNonNegative(metrics.eventLoopMaxMs);
    const loopWindow = finiteNonNegative(metrics.eventLoopWindowMs);
    const queueLag = finiteNonNegative(metrics.commentQueueLagMs);
    const rssMb = finiteNonNegative(metrics.rssMb);

    this.severeLoopSamples = p99 > L3_LOOP_MS || loopMax > L3_LOOP_MS
      ? this.severeLoopSamples + 1 : 0;

    let target: LoadLevel | null = null;
    if (rssMb >= this.rssThresholdMb || this.severeLoopSamples >= L3_LOOP_REPEATS) target = 'L3';
    else if (p99 > L2_P99_MS || queueLag > L2_QUEUE_LAG_MS) target = 'L2';
    else if (queueLag > L1_QUEUE_LAG_MS
      || (p99 > L1_P99_MS && loopWindow >= L1_P99_WINDOW_MS)) target = 'L1';

    const currentIndex = LEVELS.indexOf(this.autoLevel);
    if (target !== null && LEVELS.indexOf(target) > currentIndex) {
      this.autoLevel = target;
      this.recoverySinceMs = null;
    } else if (this.autoLevel !== 'L0' && this.stableBelowCurrentThreshold(this.autoLevel, p99, queueLag, rssMb)) {
      this.recoverySinceMs ??= nowMs;
      if (nowMs - this.recoverySinceMs >= RECOVERY_STABLE_MS) {
        this.autoLevel = LEVELS[Math.max(0, currentIndex - 1)]!;
        this.recoverySinceMs = nowMs;
      }
    } else {
      this.recoverySinceMs = null;
    }
    return this.state();
  }

  private stableBelowCurrentThreshold(level: LoadLevel, p99: number, queueLag: number, rssMb: number): boolean {
    if (rssMb >= this.rssThresholdMb || this.severeLoopSamples > 0) return false;
    if (level === 'L3') return p99 <= L2_P99_MS && queueLag <= L2_QUEUE_LAG_MS;
    if (level === 'L2') return p99 <= L1_P99_MS && queueLag <= L1_QUEUE_LAG_MS;
    return p99 <= L1_P99_MS && queueLag <= L1_QUEUE_LAG_MS;
  }
}

export function loadL3RssThresholdFromEnv(value: string | undefined): number {
  if (value === undefined || value.trim() === '') return DEFAULT_LOAD_L3_RSS_THRESHOLD_MB;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 256 && parsed <= 16_384
    ? parsed : DEFAULT_LOAD_L3_RSS_THRESHOLD_MB;
}

function finiteNonNegative(value: number | null): number {
  return value !== null && Number.isFinite(value) && value >= 0 ? value : 0;
}
