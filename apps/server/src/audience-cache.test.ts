import { describe, expect, it, vi } from 'vitest';
import { Store } from '@quiz/persistence';
import { Audience, AudienceManager } from './audience';

describe('shared Audience character cache', () => {
  it('loads 20k players once, serves repeated O(1) Map lookups, and reflects character changes', () => {
    const store = {
      latestCharacterOf: vi.fn((playerIds: string[]) => new Map(playerIds.map((playerId) => [playerId, `chibi-${playerId}`]))),
    };
    const audience = new Audience(store);
    const playerIds = Array.from({ length: 20_000 }, (_, index) => `player-${index}`);

    expect(audience.latestCharacters(playerIds)).toHaveProperty('size', 20_000);
    for (const playerId of playerIds) expect(audience.getCharacter(playerId)).toBe(`chibi-${playerId}`);
    expect(store.latestCharacterOf).toHaveBeenCalledTimes(1);

    audience.rememberCharacter('player-0', 'chibi-updated');
    expect(audience.latestCharacters(playerIds).get('player-0')).toBe('chibi-updated');
    expect(store.latestCharacterOf).toHaveBeenCalledTimes(1);
  });

  it('keeps Quiz lobby assignments in the shared cache', () => {
    const store = new Store(':memory:');
    const audience = new Audience(store);
    const manager = new AudienceManager(store, ['chibi-1', 'chibi-2'], 20261205, audience);
    try {
      manager.openLobby();
      expect(manager.onLobbyKeyword('MOCK:player-1', 'Player 1', 100)).toBe(true);
      const characterId = manager.characterOf('MOCK:player-1', 100);
      expect(characterId).toBeDefined();
      expect(audience.getCharacter('MOCK:player-1')).toBe(characterId);
    } finally {
      store.close();
    }
  });
});
