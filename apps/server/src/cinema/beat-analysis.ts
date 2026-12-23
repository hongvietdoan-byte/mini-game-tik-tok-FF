import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { constants, setPriority } from 'node:os';
import { createReadStream } from 'node:fs';
import { readFile, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  CinemaMediaBeatsResponseSchema,
  type CinemaMediaBeatStatus,
  type CinemaMediaBeatsResponse,
  type CinemaMediaRecord,
} from '@quiz/contracts';
import type { CinemaMediaLibrary } from './media-library';

const ANALYSIS_TIMEOUT_MS = 60_000;
const PLAYING_RETRY_MS = 1_000;
const ANALYZER_VERSION = 1;
const MIN_READY_CONFIDENCE = 0.3;

type StoredBeats = {
  version: number;
  mediaHash: string;
  status: 'READY' | 'LOW_CONFIDENCE' | 'FAILED';
  result?: CinemaMediaBeatsResponse;
};

export type BeatAnalyzerRunner = (inputPath: string, outputPath: string, signal: AbortSignal) => Promise<void>;

export type CinemaBeatAnalysisOptions = {
  analyzerScriptPath?: string;
  ffmpegPath?: string;
  timeoutMs?: number;
  playingRetryMs?: number;
  runner?: BeatAnalyzerRunner;
};

function sidecarPath(mediaPath: string, mediaHash: string) {
  return `${mediaPath}.${mediaHash}.beats.json`;
}

async function hashFile(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path)) hash.update(chunk as Buffer);
  return hash.digest('hex');
}

function isStatus(value: unknown): value is StoredBeats['status'] {
  return value === 'READY' || value === 'LOW_CONFIDENCE' || value === 'FAILED';
}

function toResult(value: unknown): CinemaMediaBeatsResponse | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (!Array.isArray(record.sections)) return null;
  const parsed = CinemaMediaBeatsResponseSchema.safeParse({
    bpm: record.bpm,
    confidence: record.confidence,
    beatsMs: record.beatsMs,
    // The analyzer also exposes LOW energy spans; the public contract intentionally includes only MID/HIGH.
    sections: record.sections.filter((section) => section && typeof section === 'object'
      && ((section as Record<string, unknown>).level === 'MID' || (section as Record<string, unknown>).level === 'HIGH')),
  });
  return parsed.success ? parsed.data : null;
}

function runAnalyzerProcess(scriptPath: string, ffmpegPath: string | undefined, timeoutMs: number): BeatAnalyzerRunner {
  return (inputPath, outputPath, signal) => new Promise<void>((resolveRun, rejectRun) => {
    const args = [scriptPath, '--input', inputPath, '--output', outputPath, '--summary'];
    if (ffmpegPath) args.push('--ffmpeg', ffmpegPath);
    const child = spawn(process.execPath, args, { windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
    const stderrChunks: Buffer[] = [];
    let stderrBytes = 0;
    child.stderr?.on('data', (chunk: Buffer) => {
      if (stderrBytes >= 16_384) return;
      const limited = chunk.subarray(0, 16_384 - stderrBytes);
      stderrChunks.push(limited);
      stderrBytes += limited.length;
    });
    let settled = false;
    let timedOut = false;
    let priorityError: Error | null = null;
    let timeout: ReturnType<typeof setTimeout> | null = null;
    let killTimer: ReturnType<typeof setTimeout> | null = null;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      if (killTimer) clearTimeout(killTimer);
      signal.removeEventListener('abort', abort);
      if (error) rejectRun(error);
      else resolveRun();
    };
    const abort = () => {
      child.kill();
      killTimer = setTimeout(() => child.kill('SIGKILL'), 1_000);
    };
    child.once('spawn', () => {
      try {
        if (child.pid === undefined) throw new Error('Beat worker did not expose a process id.');
        setPriority(child.pid, constants.priority.PRIORITY_BELOW_NORMAL);
      } catch (error) {
        priorityError = error instanceof Error ? error : new Error(String(error));
        child.kill();
      }
    });
    child.once('error', (error) => finish(error));
    child.once('close', (code, signalCode) => {
      const detail = Buffer.concat(stderrChunks).toString('utf8').trim();
      if (signal.aborted) finish(new Error('Beat worker cancelled.'));
      else if (timedOut) finish(new Error(`Beat analysis exceeded ${timeoutMs} milliseconds.`));
      else if (priorityError) finish(new Error(`Could not lower beat worker priority: ${priorityError.message}`));
      else if (code !== 0) finish(new Error(`Beat analyzer exited (${code ?? signalCode ?? 'unknown'})${detail ? `: ${detail}` : ''}`));
      else finish();
    });
    timeout = setTimeout(() => {
      timedOut = true;
      child.kill();
      killTimer = setTimeout(() => child.kill('SIGKILL'), 1_000);
    }, timeoutMs);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });
}

/**
 * Serial, low-priority beat analysis. Status is held outside Cinema snapshots; full beat arrays are only
 * returned by the dedicated GET route. Each cache file is a JSON sidecar adjacent to the source media.
 */
export class CinemaBeatAnalysis {
  private readonly statuses = new Map<string, CinemaMediaBeatStatus>();
  private readonly results = new Map<string, CinemaMediaBeatsResponse>();
  private readonly queue: string[] = [];
  private readonly queued = new Set<string>();
  private activeId: string | null = null;
  private activeAbort: AbortController | null = null;
  private activeTask: Promise<void> | null = null;
  private pumpTimer: ReturnType<typeof setTimeout> | null = null;
  private disposed = false;
  private readonly timeoutMs: number;
  private readonly playingRetryMs: number;
  private readonly runner: BeatAnalyzerRunner;

  constructor(
    private readonly library: CinemaMediaLibrary,
    private readonly isPlaying: () => boolean,
    options: CinemaBeatAnalysisOptions = {},
  ) {
    this.timeoutMs = options.timeoutMs ?? ANALYSIS_TIMEOUT_MS;
    this.playingRetryMs = options.playingRetryMs ?? PLAYING_RETRY_MS;
    this.runner = options.runner ?? runAnalyzerProcess(
      options.analyzerScriptPath ?? resolve(process.cwd(), 'tools/analyze-beats.mjs'),
      options.ffmpegPath ?? process.env.FFMPEG_PATH,
      this.timeoutMs,
    );
  }

  status(record: CinemaMediaRecord): CinemaMediaBeatStatus {
    if (record.kind !== 'LOCAL') return 'UNSUPPORTED';
    return this.statuses.get(record.id) ?? 'NONE';
  }

  result(mediaId: string): CinemaMediaBeatsResponse | null {
    return this.results.get(mediaId) ?? null;
  }

  request(mediaId: string): CinemaMediaBeatStatus {
    if (this.disposed) return 'FAILED';
    const record = this.library.get(mediaId);
    if (!record) return 'FAILED';
    if (record.kind !== 'LOCAL') {
      this.statuses.set(mediaId, 'UNSUPPORTED');
      return 'UNSUPPORTED';
    }
    const current = this.status(record);
    if (current === 'ANALYZING' || current === 'READY' || current === 'LOW_CONFIDENCE' || current === 'FAILED') return current;
    this.statuses.set(mediaId, 'ANALYZING');
    if (!this.queued.has(mediaId)) {
      this.queue.push(mediaId);
      this.queued.add(mediaId);
    }
    this.schedulePump();
    return 'ANALYZING';
  }

  async cancel(mediaId: string): Promise<void> {
    this.queue.splice(0, this.queue.length, ...this.queue.filter((id) => id !== mediaId));
    this.queued.delete(mediaId);
    if (this.activeId === mediaId) {
      this.activeAbort?.abort();
      await this.activeTask;
    }
    this.statuses.delete(mediaId);
    this.results.delete(mediaId);
  }

  async dispose(): Promise<void> {
    if (this.disposed) return;
    this.disposed = true;
    if (this.pumpTimer) clearTimeout(this.pumpTimer);
    this.pumpTimer = null;
    this.queue.length = 0;
    this.queued.clear();
    this.activeAbort?.abort();
    await this.activeTask;
  }

  private schedulePump(delayMs = 0) {
    if (this.disposed || this.pumpTimer || this.activeId !== null) return;
    this.pumpTimer = setTimeout(() => {
      this.pumpTimer = null;
      void this.pump();
    }, delayMs);
  }

  private async pump() {
    if (this.disposed || this.activeId !== null || this.queue.length === 0) return;
    if (this.isPlaying()) {
      this.schedulePump(this.playingRetryMs);
      return;
    }
    const mediaId = this.queue.shift()!;
    this.queued.delete(mediaId);
    this.activeId = mediaId;
    const controller = new AbortController();
    this.activeAbort = controller;
    const task = this.analyze(mediaId, controller.signal);
    this.activeTask = task;
    try { await task; }
    finally {
      if (this.activeId === mediaId) this.activeId = null;
      if (this.activeAbort === controller) this.activeAbort = null;
      if (this.activeTask === task) this.activeTask = null;
      this.schedulePump();
    }
  }

  private async analyze(mediaId: string, signal: AbortSignal) {
    const record = this.library.get(mediaId);
    if (!record) {
      this.statuses.delete(mediaId);
      this.results.delete(mediaId);
      return;
    }
    if (record.kind !== 'LOCAL' || record.fileName === null) {
      this.statuses.set(mediaId, 'UNSUPPORTED');
      return;
    }
    let inputPath = '';
    let analysisOutput = '';
    let finalPath = '';
    let cacheTemp = '';
    try {
      inputPath = this.library.pathForMedia(mediaId);
      const mediaHash = await hashFile(inputPath);
      finalPath = sidecarPath(inputPath, mediaHash);
      const cached = await this.readSidecar(finalPath, mediaHash);
      if (cached) {
        this.statuses.set(mediaId, cached.status);
        if (cached.result) this.results.set(mediaId, cached.result);
        return;
      }
      if (signal.aborted || this.disposed) return;
      analysisOutput = `${finalPath}.${randomUUID()}.tmp`;
      await this.runner(inputPath, analysisOutput, signal);
      if (signal.aborted || this.disposed) return;
      const raw = JSON.parse(await readFile(analysisOutput, 'utf8')) as Record<string, unknown>;
      const result = toResult(raw);
      if (!result) throw new Error('Beat analyzer returned invalid data.');
      const status: StoredBeats['status'] = result.bpm !== null && result.confidence >= MIN_READY_CONFIDENCE ? 'READY' : 'LOW_CONFIDENCE';
      const stored: StoredBeats = { version: ANALYZER_VERSION, mediaHash, status, result };
      cacheTemp = `${finalPath}.${randomUUID()}.tmp`;
      await writeFile(cacheTemp, `${JSON.stringify(stored)}\n`, { encoding: 'utf8', flag: 'wx' });
      await rename(cacheTemp, finalPath);
      cacheTemp = '';
      this.statuses.set(mediaId, status);
      this.results.set(mediaId, result);
    } catch {
      if (signal.aborted || this.disposed) return;
      this.statuses.set(mediaId, 'FAILED');
      if (finalPath) {
        const match = /\.([a-f0-9]{64})\.beats\.json$/u.exec(finalPath);
        const hash = match?.[1];
        if (!hash) return;
        cacheTemp = `${finalPath}.${randomUUID()}.tmp`;
        try {
          await writeFile(cacheTemp, `${JSON.stringify({ version: ANALYZER_VERSION, mediaHash: hash, status: 'FAILED' } satisfies StoredBeats)}\n`, { encoding: 'utf8', flag: 'wx' });
          await rename(cacheTemp, finalPath);
          cacheTemp = '';
        } catch { /* Failure status remains visible in memory when the sidecar cannot be written. */ }
      }
    } finally {
      if (analysisOutput) await rm(analysisOutput, { force: true }).catch(() => undefined);
      if (cacheTemp) await rm(cacheTemp, { force: true }).catch(() => undefined);
    }
  }

  private async readSidecar(path: string, mediaHash: string): Promise<StoredBeats | null> {
    try {
      const stored = JSON.parse(await readFile(path, 'utf8')) as Partial<StoredBeats>;
      if (stored.version !== ANALYZER_VERSION || stored.mediaHash !== mediaHash || !isStatus(stored.status)) return null;
      if (stored.status === 'FAILED') return { version: ANALYZER_VERSION, mediaHash, status: 'FAILED' };
      const result = toResult(stored.result);
      return result ? { version: ANALYZER_VERSION, mediaHash, status: stored.status, result } : null;
    } catch { return null; }
  }
}
