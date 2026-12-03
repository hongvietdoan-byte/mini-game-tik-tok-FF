import type { CommentPersistenceMode } from '@quiz/persistence';

/** Worker is the server default; sync is an explicit recovery/diagnostic override. */
export function commentPersistenceModeFromEnv(value: string | undefined): CommentPersistenceMode {
  return value === 'sync' ? 'sync' : 'worker';
}
