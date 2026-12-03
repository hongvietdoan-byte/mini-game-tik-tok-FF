import { describe, expect, it } from 'vitest';
import { commentPersistenceModeFromEnv } from './persistence-mode';

describe('comment persistence mode', () => {
  it('uses worker when QUIZ_PERSIST_MODE is omitted or not an explicit sync override', () => {
    expect(commentPersistenceModeFromEnv(undefined)).toBe('worker');
    expect(commentPersistenceModeFromEnv('worker')).toBe('worker');
  });

  it('uses sync only when QUIZ_PERSIST_MODE=sync', () => {
    expect(commentPersistenceModeFromEnv('sync')).toBe('sync');
  });
});
