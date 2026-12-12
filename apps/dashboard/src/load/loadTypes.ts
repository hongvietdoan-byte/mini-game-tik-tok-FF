export type LoadLevel = 'ok' | 'warn' | 'bad';
export type LoadStage = 'AUTO' | 'L0' | 'L1' | 'L2' | 'L3';
export type LoadMetricView = {
  id: string;
  label: string;
  value: number | null;
  unit: string;
  points: number[];
  level: LoadLevel;
};
export type LoadBoardView = {
  level: LoadLevel;
  activeLevel: LoadStage;
  appliedLevel?: Exclude<LoadStage, 'AUTO'>;
  source: 'mock' | 'live';
  metrics: LoadMetricView[];
  advice?: string | null;
};
