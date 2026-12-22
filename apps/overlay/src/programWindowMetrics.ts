import type { OverlayRole } from './overlayRole';

export type ProgramWindowMetrics = {
  windowCode: string;
  width: number;
  height: number;
  devicePixelRatio: number;
};

export interface ProgramWindowMetricsTarget {
  innerWidth: number;
  innerHeight: number;
  devicePixelRatio: number;
  addEventListener(type: 'resize', listener: EventListener): void;
  removeEventListener(type: 'resize', listener: EventListener): void;
  setInterval(handler: TimerHandler, timeout: number): number;
  clearInterval(id: number): void;
}

export function startProgramWindowMetricsReporting(
  role: OverlayRole,
  target: ProgramWindowMetricsTarget = window,
  post: (metrics: ProgramWindowMetrics) => void = (metrics) => {
    void fetch('/api/program-window/metrics', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(metrics),
    }).catch(() => {});
  },
  createWindowCode: () => string = () => crypto.randomUUID(),
): () => void {
  if (role !== 'program') return () => {};
  const windowCode = createWindowCode();
  const reportMetrics = () => post({
    windowCode,
    width: target.innerWidth,
    height: target.innerHeight,
    devicePixelRatio: target.devicePixelRatio,
  });
  reportMetrics();
  target.addEventListener('resize', reportMetrics);
  const keepAlive = target.setInterval(reportMetrics, 2_000);
  return () => {
    target.removeEventListener('resize', reportMetrics);
    target.clearInterval(keepAlive);
  };
}
