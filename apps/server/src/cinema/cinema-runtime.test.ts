import { describe, expect, it } from 'vitest';
import { Store } from '@quiz/persistence';
import { CinemaRuntime } from './cinema-runtime';
import { CinemaMediaLibrary } from './media-library';

describe('Cinema runtime mode epochs and media ACKs', () => {
  it('switches modes 20 times, executes duplicate commands once, and rejects stale revisions', () => {
    const store = new Store(':memory:');
    const library = new CinemaMediaLibrary(store, 'unused');
    const cinema = new CinemaRuntime(store, library, () => 1000, () => null);
    try {
      for (let index = 0; index < 20; index += 1) {
        const appMode = index % 2 === 0 ? 'CINEMA' : 'QUIZ';
        const command = { commandId: `mode-${index}`, expectedRevision: cinema.modeEpoch, appMode } as const;
        const ack = cinema.changeMode(command);
        expect(ack.ok).toBe(true);
        expect(cinema.changeMode(command).duplicate).toBe(true);
      }
      expect(cinema.modeEpoch).toBe(20);
      expect(cinema.changeMode({ commandId: 'stale', expectedRevision: 0, appMode: 'CINEMA' })).toMatchObject({ ok: false, code: 'STALE_REVISION' });
    } finally {
      store.close();
    }
  });

  it('locks switching while a quiz round is active and provides the round number', () => {
    const store = new Store(':memory:');
    const cinema = new CinemaRuntime(store, new CinemaMediaLibrary(store, 'unused'), () => 0, () => ({ state: 'ACCEPTING', roundNumber: 3 }));
    try {
      expect(cinema.changeMode({ commandId: 'locked', expectedRevision: 0, appMode: 'CINEMA' })).toMatchObject({
        ok: false, code: 'QUIZ_ROUND_RUNNING', message: 'Đang chạy vòng 3 — kết thúc vòng để chuyển.',
      });
    } finally {
      store.close();
    }
  });
});
