import type { LoadLevel } from '@quiz/contracts';

const LEVELS: readonly LoadLevel[] = ['L0', 'L1', 'L2', 'L3'];
const L1_P99_MS = 50;
const L1_QUEUE_LAG_MS = 2_000;
const L1_P99_SUSTAINED_MS = 30_000;
const L2_P99_MS = 80;
const L2_P99_CONSECUTIVE_SAMPLES = 3;
const L2_QUEUE_LAG_MS = 5_000;
const L3_P99_MS = 200;
const L3_P99_CONSECUTIVE_SAMPLES = 3;
const L3_LOOP_MAX_EMERGENCY_MS = 1_000;
const WARMUP_MS = 5_000;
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
  private l3P99Samples = 0;
  private l2P99Samples = 0;
  private l1P99SinceMs: number | null = null;
  private warmupUntilMs: number | null = null;
  private recoverySinceMs: number | null = null;
  private lastTransitionReason: string | null = null;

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
    const previousLevel = this.state().level;
    this.forcedLevel = level;
    this.recoverySinceMs = null;
    if (this.state().level !== previousLevel)
      this.lastTransitionReason = level === null ? 'admin removed forced level' : `admin forced ${level}`;
    return this.state();
  }

  /** Starts a fresh 5-second p99-only warm-up after a round or LIVE connection begins. */
  beginWarmup(nowMs: number): void {
    this.warmupUntilMs = nowMs + WARMUP_MS;
    this.l3P99Samples = 0;
    this.l2P99Samples = 0;
    this.l1P99SinceMs = null;
  }

  transitionReason(): string | null {
    return this.lastTransitionReason;
  }

  sample(metrics: LoadLevelMetrics, nowMs: number): LoadLevelState {
    this.warmupUntilMs ??= nowMs + WARMUP_MS;
    const p99 = finiteNonNegative(metrics.eventLoopP99Ms);
    const loopMax = finiteNonNegative(metrics.eventLoopMaxMs);
    const queueLag = finiteNonNegative(metrics.commentQueueLagMs);
    const rssMb = finiteNonNegative(metrics.rssMb);

    const p99Warmup = nowMs < this.warmupUntilMs;
    if (p99Warmup) {
      this.l2P99Samples = 0;
      this.l3P99Samples = 0;
      this.l1P99SinceMs = null;
    } else {
      this.l2P99Samples = p99 > L2_P99_MS ? this.l2P99Samples + 1 : 0;
      this.l3P99Samples = p99 > L3_P99_MS ? this.l3P99Samples + 1 : 0;
      this.l1P99SinceMs = p99 > L1_P99_MS ? (this.l1P99SinceMs ?? nowMs) : null;
    }

    const currentIndex = LEVELS.indexOf(this.autoLevel);
    let target: LoadLevel | null = null;
    let reason: string | null = null;
    if (rssMb >= this.rssThresholdMb) {
      target = 'L3';
      reason = `RSS >= ${this.rssThresholdMb} MB`;
    } else if (loopMax > L3_LOOP_MAX_EMERGENCY_MS) {
      target = 'L3';
      reason = `eventLoopMax > ${L3_LOOP_MAX_EMERGENCY_MS} ms (emergency)`;
    } else if (this.l3P99Samples >= L3_P99_CONSECUTIVE_SAMPLES) {
      // Sustained severe p99 may promote L2 to L3; lower levels climb one
      // step at a time and cannot jump directly to L3.
      target = currentIndex >= LEVELS.indexOf('L2') ? 'L3' : 'L2';
      reason = `eventLoopP99 > ${L3_P99_MS} ms for ${L3_P99_CONSECUTIVE_SAMPLES} consecutive windows`;
    } else if (queueLag > L2_QUEUE_LAG_MS) {
      target = 'L2';
      reason = `queueLag > ${L2_QUEUE_LAG_MS} ms`;
    } else if (!p99Warmup && this.l2P99Samples >= L2_P99_CONSECUTIVE_SAMPLES) {
      target = 'L2';
      reason = `p99 > ${L2_P99_MS} ms for ${L2_P99_CONSECUTIVE_SAMPLES} consecutive samples`;
    } else if (queueLag > L1_QUEUE_LAG_MS) {
      target = 'L1';
      reason = `queueLag > ${L1_QUEUE_LAG_MS} ms`;
    } else if (!p99Warmup && this.l1P99SinceMs !== null && nowMs - this.l1P99SinceMs >= L1_P99_SUSTAINED_MS) {
      target = 'L1';
      reason = `p99 > ${L1_P99_MS} ms sustained for ${L1_P99_SUSTAINED_MS} ms`;
    }

    if (target !== null && LEVELS.indexOf(target) > currentIndex) {
      const urgent = rssMb >= this.rssThresholdMb || loopMax > L3_LOOP_MAX_EMERGENCY_MS;
      this.autoLevel = LEVELS[urgent ? LEVELS.length - 1 : Math.min(currentIndex + 1, LEVELS.indexOf(target))]!;
      this.recoverySinceMs = null;
      this.lastTransitionReason = this.autoLevel === target || urgent
        ? reason
        : `${reason}; stepped to ${this.autoLevel} toward ${target}`;
    } else if (this.autoLevel !== 'L0' &&
      this.stableBelowCurrentThreshold(this.autoLevel, p99, loopMax, queueLag, rssMb)) {
      this.recoverySinceMs ??= nowMs;
      if (nowMs - this.recoverySinceMs >= RECOVERY_STABLE_MS) {
        this.autoLevel = LEVELS[Math.max(0, currentIndex - 1)]!;
        this.recoverySinceMs = nowMs;
        this.lastTransitionReason = `stable below current level for ${RECOVERY_STABLE_MS} ms`;
      }
    } else {
      this.recoverySinceMs = null;
    }
    return this.state();
  }

  private stableBelowCurrentThreshold(level: LoadLevel, p99: number, loopMax: number, queueLag: number, rssMb: number): boolean {
    if (rssMb >= this.rssThresholdMb || loopMax > L3_LOOP_MAX_EMERGENCY_MS) return false;
    if (level === 'L3') return p99 <= L2_P99_MS && queueLag <= L1_QUEUE_LAG_MS;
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
