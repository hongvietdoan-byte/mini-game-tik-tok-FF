import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import inspector from 'node:inspector';

type CpuProfile = inspector.Profiler.Profile;
type ProfileNode = CpuProfile['nodes'][number];

const outputPath = process.env.QUIZ_BENCH_CPU_PROFILE_PATH?.trim();
const profileQuestion = Number(process.env.QUIZ_BENCH_CPU_PROFILE_QUESTION ?? 8);
const profileState = process.env.QUIZ_BENCH_CPU_PROFILE_STATE?.trim() || 'ACCEPTING';

class ServerCpuProfiler {
  private session: inspector.Session | null = null;
  private starting: Promise<void> | null = null;
  private stopAfterStart = false;

  transition(previous: { state: string; round?: { questionIndex: number } | null }, next: { state: string; round?: { questionIndex: number } | null }) {
    if (!outputPath || !Number.isInteger(profileQuestion) || profileQuestion < 1) return;
    const targetIndex = profileQuestion - 1;
    const wasTargetState = previous.state === profileState && previous.round?.questionIndex === targetIndex;
    const isTargetState = next.state === profileState && next.round?.questionIndex === targetIndex;
    if (!wasTargetState && isTargetState) void this.start();
    else if (wasTargetState && !isTargetState) void this.stop();
  }

  private async post(session: inspector.Session, method: 'Profiler.enable' | 'Profiler.start') {
    await new Promise<void>((resolve, reject) => session.post(method, (error) => error ? reject(error) : resolve()));
  }

  private async start() {
    if (this.session || this.starting) return;
    const session = new inspector.Session();
    session.connect();
    this.starting = (async () => {
      try {
        await this.post(session, 'Profiler.enable');
        await this.post(session, 'Profiler.start');
        this.session = session;
        console.log(`[bench-cpu-profile] started pid=${process.pid} state=${profileState} question=${profileQuestion} output=${outputPath}`);
      } catch (error) {
        session.disconnect();
        console.error(`[bench-cpu-profile] start failed: ${error instanceof Error ? error.message : String(error)}`);
      }
    })();
    await this.starting;
    this.starting = null;
    if (this.stopAfterStart) {
      this.stopAfterStart = false;
      await this.stop();
    }
  }

  private async stop() {
    if (this.starting) {
      this.stopAfterStart = true;
      await this.starting;
      if (this.stopAfterStart) {
        this.stopAfterStart = false;
        await this.stop();
      }
      return;
    }
    const session = this.session;
    if (!session || !outputPath) return;
    this.session = null;
    try {
      const profile = await new Promise<CpuProfile>((resolve, reject) => {
        session.post('Profiler.stop', (error, result) => {
          if (error) reject(error);
          else resolve(result.profile);
        });
      });
      mkdirSync(dirname(outputPath), { recursive: true });
      writeFileSync(outputPath, JSON.stringify(profile));
      console.log(`[bench-cpu-profile] saved state=${profileState} question=${profileQuestion} output=${outputPath}`);
      console.log(`[bench-cpu-top] ${JSON.stringify(summarizeCpuProfile(profile))}`);
    } catch (error) {
      console.error(`[bench-cpu-profile] stop failed: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      session.disconnect();
    }
  }
}

function summarizeCpuProfile(profile: CpuProfile) {
  const nodes = new Map<number, ProfileNode>(profile.nodes.map((node) => [node.id, node]));
  const selfUs = new Map<number, number>();
  const samples = profile.samples ?? [];
  const timeDeltas = profile.timeDeltas ?? [];
  for (let index = 0; index < samples.length; index += 1) {
    const nodeId = samples[index]!;
    selfUs.set(nodeId, (selfUs.get(nodeId) ?? 0) + (timeDeltas[index] ?? 0));
  }
  return [...selfUs]
    .map(([nodeId, durationUs]) => {
      const frame = nodes.get(nodeId)?.callFrame;
      return {
        functionName: frame?.functionName || '(anonymous)',
        url: frame?.url ?? '',
        selfMs: Number((durationUs / 1_000).toFixed(2)),
      };
    })
    .sort((left, right) => right.selfMs - left.selfMs)
    .slice(0, 10);
}

export const serverCpuProfiler = new ServerCpuProfiler();
