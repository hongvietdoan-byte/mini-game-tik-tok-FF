import type Database from 'better-sqlite3';

export type BenchSpanRecorder = (label: string, startMs: number, endMs: number) => void;

const PROFILE_ENABLED = process.env.QUIZ_BENCH_PROFILE_STEPS === '1';
let currentSqlPhase = 'OUTSIDE';
const sqlCountsByPhase = new Map<string, { statements: number; exec: number; pragma: number; transactions: number; iterates: number }>();

function countSqlOperation(kind: 'statements' | 'exec' | 'pragma' | 'transactions' | 'iterates') {
  if (!PROFILE_ENABLED) return;
  const counts = sqlCountsByPhase.get(currentSqlPhase) ?? { statements: 0, exec: 0, pragma: 0, transactions: 0, iterates: 0 };
  counts[kind] += 1;
  sqlCountsByPhase.set(currentSqlPhase, counts);
}

export function withSqlProfilePhase<T>(phase: string | undefined, run: () => T): T {
  if (!PROFILE_ENABLED || !phase) return run();
  const previous = currentSqlPhase;
  currentSqlPhase = phase;
  try { return run(); }
  finally { currentSqlPhase = previous; }
}

export function reportMainConnectionSqlCounts() {
  if (!PROFILE_ENABLED) return;
  const phases = Object.fromEntries([...sqlCountsByPhase].map(([phase, counts]) => [phase, { ...counts }]));
  const totals = Object.values(phases).reduce((sum, counts) => ({
    statements: sum.statements + counts.statements,
    exec: sum.exec + counts.exec,
    pragma: sum.pragma + counts.pragma,
    transactions: sum.transactions + counts.transactions,
    iterates: sum.iterates + counts.iterates,
  }), { statements: 0, exec: 0, pragma: 0, transactions: 0, iterates: 0 });
  console.log(`[bench-sql-counts] connection=server totals=${JSON.stringify(totals)} phases=${JSON.stringify(phases)}`);
}

function measure<T>(
  label: string,
  sql: string,
  record: BenchSpanRecorder,
  run: () => T,
): T {
  if (!PROFILE_ENABLED) return run();
  if (label.startsWith('sqlite.Statement.') && !label.startsWith('sqlite.Statement.iterate.')) countSqlOperation('statements');
  else if (label === 'sqlite.Database.exec') countSqlOperation('exec');
  else if (label === 'sqlite.Database.pragma') countSqlOperation('pragma');
  else if (label.startsWith('sqlite.Database.transaction')) countSqlOperation('transactions');
  const startedAtMs = Number(process.hrtime.bigint()) / 1_000_000;
  try {
    return run();
  } finally {
    const endedAtMs = Number(process.hrtime.bigint()) / 1_000_000;
    const durationMs = endedAtMs - startedAtMs;
    const compactSql = sql.replace(/\s+/g, ' ').trim().slice(0, 80);
    record(`${label} sql=${compactSql}`, startedAtMs, endedAtMs);
    if (durationMs > 5) {
      const stack = new Error().stack?.split(/\r?\n/).slice(3, 6).map((frame) => frame.trim()).join(' <- ') ?? 'stack=unknown';
      console.log(`[bench-sql] ms=${durationMs.toFixed(2)} sql=${compactSql} stack=${stack}`);
    }
  }
}

function instrumentStatement(statement: any, sql: string, record: BenchSpanRecorder) {
  for (const method of ['run', 'get', 'all'] as const) {
    const original = statement[method].bind(statement) as (...args: unknown[]) => unknown;
    Object.defineProperty(statement, method, {
      configurable: true,
      writable: true,
      value: (...args: unknown[]) => measure(`sqlite.Statement.${method}`, sql, record, () => original(...args)),
    });
  }
  const originalIterate = statement.iterate.bind(statement) as (...args: unknown[]) => Iterator<unknown>;
  Object.defineProperty(statement, 'iterate', {
    configurable: true,
    writable: true,
    value: (...args: unknown[]) => {
      const iterator = originalIterate(...args);
      countSqlOperation('iterates');
      return new Proxy(iterator, {
        get(target, property) {
          if (property === Symbol.iterator) return () => iterator;
          const member = Reflect.get(target, property, target) as unknown;
          if ((property === 'next' || property === 'return' || property === 'throw') && typeof member === 'function')
            return (...stepArgs: unknown[]) => measure(`sqlite.Statement.iterate.${String(property)}`, sql, record,
              () => Reflect.apply(member, target, stepArgs));
          return member;
        },
      });
    },
  });
  return statement;
}

/** Instruments one connection only; the comment worker has its own connection and reports its checkpoint intervals. */
export function instrumentSqliteConnection(database: Database.Database, record: BenchSpanRecorder) {
  if (!PROFILE_ENABLED) return database;
  const originalPrepare = database.prepare.bind(database) as (...args: any[]) => any;
  Object.defineProperty(database, 'prepare', {
    configurable: true,
    writable: true,
    value: (sql: string, ...args: unknown[]) => instrumentStatement(originalPrepare(sql, ...args), sql, record),
  });
  for (const method of ['exec', 'pragma'] as const) {
    const original = database[method].bind(database) as (...args: any[]) => any;
    Object.defineProperty(database, method, {
      configurable: true,
      writable: true,
      value: (sql: string, ...args: unknown[]) => measure(`sqlite.Database.${method}`, String(sql), record,
        () => original(sql, ...args)),
    });
  }
  const originalTransaction = database.transaction.bind(database) as (...args: any[]) => any;
  Object.defineProperty(database, 'transaction', {
    configurable: true,
    writable: true,
    value: (...args: unknown[]) => {
      const transaction = originalTransaction(...args);
      return new Proxy(transaction, {
        apply(target, _thisArg, callArgs) {
          return measure('sqlite.Database.transaction', 'transaction', record,
            () => Reflect.apply(target, target, callArgs));
        },
        get(target, property) {
          const member = Reflect.get(target, property, target) as unknown;
          if (['immediate', 'deferred', 'exclusive'].includes(String(property)) && typeof member === 'function')
            return (...callArgs: unknown[]) => measure(`sqlite.Database.transaction.${String(property)}`, 'transaction', record,
              () => Reflect.apply(member, target, callArgs));
          return member;
        },
      });
    },
  });
  return database;
}
