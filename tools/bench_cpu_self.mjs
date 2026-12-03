import { appendFile } from 'node:fs';
import { availableParallelism } from 'node:os';
import { isMainThread } from 'node:worker_threads';

const file = process.env.QUIZ_BENCH_CPU_SELF_LOG;
if (file && isMainThread) {
  let cpu = process.cpuUsage();
  let at = performance.now();
  const role = (process.argv[1] ?? 'node').replaceAll('\\', '/').split('/').at(-1);
  setInterval(() => {
    const now = performance.now();
    const used = process.cpuUsage(cpu);
    const pct = (used.user + used.system) / 1_000 / (now - at) / availableParallelism() * 100;
    cpu = process.cpuUsage();
    at = now;
    appendFile(file, `${JSON.stringify({ t: Date.now(), pid: process.pid, role, pct: +pct.toFixed(2) })}\n`, () => {});
  }, 1_000).unref();
}
