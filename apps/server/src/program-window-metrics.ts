export type ProgramWindowMetrics = {
  windowCode: string;
  width: number;
  height: number;
  devicePixelRatio: number;
  updatedAtMs: number;
};

const PROGRAM_WINDOW_METRICS_TTL_MS = 10_000;

/** In-memory, short-lived viewport reports from the program overlay only. */
export class ProgramWindowMetricsStore {
  private readonly records = new Map<string, ProgramWindowMetrics>();

  constructor(private readonly now: () => number) {}

  record(input: Omit<ProgramWindowMetrics, 'updatedAtMs'>): ProgramWindowMetrics {
    const record = { ...input, updatedAtMs: this.now() };
    this.prune(record.updatedAtMs);
    this.records.set(record.windowCode, record);
    return record;
  }

  list(): ProgramWindowMetrics[] {
    const nowMs = this.now();
    this.prune(nowMs);
    return [...this.records.values()].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }

  private prune(nowMs: number): void {
    for (const [windowCode, record] of this.records) {
      if (nowMs - record.updatedAtMs >= PROGRAM_WINDOW_METRICS_TTL_MS) this.records.delete(windowCode);
    }
  }
}
