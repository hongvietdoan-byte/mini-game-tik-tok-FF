import { describe, expect, it } from 'vitest';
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
    } finally {
      store.close();
    }
  });
});
