export type LoadLevel = 'ok' | 'warn' | 'bad';
export type LoadStage = 'AUTO' | 'L1' | 'L2' | 'L3';
export type LoadMetricView = {
  id: string;
  label: string;
  value: number;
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
};
