import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import Database from 'better-sqlite3';
import { Store } from './index';

describe('Cinema P1 migration', () => {
  it('adds only the media table and initializes compatible mode settings', () => {
    const store = new Store(':memory:');
    try {
      const table = store.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'cinema_media'").get();
      expect(table).toBeTruthy();
      expect(store.getJsonSetting('app_mode')).toBe('QUIZ');
      expect(store.getJsonSetting('mode_epoch')).toBe(0);
      const foreignKeys = store.raw.prepare('PRAGMA foreign_key_list(cinema_media)').all();
      expect(foreignKeys).toEqual([]);
      store.raw.prepare(
        `INSERT INTO cinema_media (id, label, file_rel_path, size_bytes, created_at_ms, updated_at_ms)
         VALUES ('legacy-media', 'Old video', 'legacy.mp4', 1, 1, 1)`,
      ).run();
      expect(store.raw.prepare('SELECT source FROM cinema_media WHERE id = ?').get('legacy-media')).toEqual({ source: 'FILE' });
      expect(store.raw.prepare('SELECT is_live FROM cinema_media WHERE id = ?').get('legacy-media')).toEqual({ is_live: 0 });
    } finally {
      store.close();
    }
  });

  it('migrates a saved Cinema background to BACKGROUND and defaults existing media to PLAYBACK', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'cinema-media-usage-migration-'));
    const path = join(directory, 'legacy.db');
    let store: Store | null = null;
    try {
      store = new Store(path);
      store.raw.prepare(
        `INSERT INTO cinema_media (id, kind, label, file_rel_path, size_bytes, created_at_ms, updated_at_ms)
         VALUES ('legacy-background', 'LOCAL', 'Background', 'background.mp4', 10, 1, 1),
                ('legacy-playback', 'LOCAL', 'Playback', 'playback.mp4', 20, 2, 2)`,
      ).run();
      store.setJsonSetting('cinema_background', { mediaId: 'legacy-background' }, 3);
      store.close();
      store = null;

      const legacy = new Database(path);
      legacy.exec('ALTER TABLE cinema_media DROP COLUMN is_live; ALTER TABLE cinema_media DROP COLUMN usage');
      legacy.prepare('DELETE FROM __drizzle_migrations WHERE created_at = (SELECT MAX(created_at) FROM __drizzle_migrations)').run();
      legacy.prepare('DELETE FROM __drizzle_migrations WHERE created_at = (SELECT MAX(created_at) FROM __drizzle_migrations)').run();
      legacy.close();

      store = new Store(path);
      expect(store.raw.prepare('SELECT id, usage FROM cinema_media ORDER BY id').all()).toEqual([
        { id: 'legacy-background', usage: 'BACKGROUND' },
        { id: 'legacy-playback', usage: 'PLAYBACK' },
      ]);
      expect(store.raw.prepare('SELECT id, is_live FROM cinema_media ORDER BY id').all()).toEqual([
        { id: 'legacy-background', is_live: 0 },
        { id: 'legacy-playback', is_live: 0 },
      ]);
    } finally {
      store?.close();
      await rm(directory, { recursive: true, force: true });
    }
  });
});
