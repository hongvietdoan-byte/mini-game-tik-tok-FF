import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CINEMA_FX, DEFAULT_CINEMA_HYPE_LED } from '@quiz/contracts';
import type { CinemaSnapshot } from '@quiz/contracts';
import { CinemaCharacterEnricher, loadCinemaBackSpriteIds } from './character-enrichment';

const backIds = ['chibi-002-a124-back', 'chibi-004-alvaro-back', 'chibi-005-andrew-back'];

function snapshot(playerIds: string[]): CinemaSnapshot {
  return {
    revision: 1,
    loop: false,
    background: { mediaId: null },
    media: { state: 'EMPTY', mediaId: null, kind: null, remoteId: null, isLive: false, positionMs: 0, durationMs: null, paused: false, startsAtServerMs: null, error: null },
    poll: { state: 'IDLE' },
    hype: { enabled: false, energy: 0, partyUntilMs: null, actions: [] },
    hypeLed: { ...DEFAULT_CINEMA_HYPE_LED },
    audience: {
      variant: 'A',
      slots: playerIds.map((playerId, index) => ({
        slotId: `seat-${index + 1}`, playerId, spriteId: `front-placeholder-${index + 1}`,
        safeDisplayName: `Player ${index + 1}`, likeCount: 10, rank: index + 1, tier: 'audience' as const,
      })),
    },
    likeRules: { audienceThreshold: 100 }, mc: { visible: false, mode: 'AUTO', text: null, pose: 'IDLE', cueId: null, autoHideAfterMs: 4_000 }, lighting: 'WAITING', fx: DEFAULT_CINEMA_FX,
    audio: { seq: 0, command: null, playback: null },
  };
}

describe('Cinema character enrichment', () => {
  it('loads only back-facing character IDs from the back manifest', async () => {
    const assetsRoot = await mkdtemp(join(tmpdir(), 'cinema-back-manifest-'));
    const manifestDir = join(assetsRoot, 'chibi-clean-back');
    try {
      await mkdir(manifestDir);
      await writeFile(join(manifestDir, 'manifest.json'), JSON.stringify({ characters: [
        { id: 'chibi-002-a124-back', front: 'chibi-clean/chibi-002-a124.png' },
        { id: 'chibi-004-alvaro', front: 'chibi-clean/chibi-004-alvaro.png' },
      ] }));
      expect(loadCinemaBackSpriteIds(assetsRoot)).toEqual(['chibi-002-a124-back']);
    } finally {
      await rm(assetsRoot, { recursive: true, force: true });
    }
  });

  it('maps the latest assigned character to its back sprite', () => {
    const lookup = vi.fn(() => new Map([['opaque-player-hash', 'chibi-002-a124']]));
    const enricher = new CinemaCharacterEnricher(backIds, lookup);
    const output = enricher.decorate(snapshot(['opaque-player-hash']), 1_000);
    expect(output.audience.slots[0]?.spriteId).toBe('chibi-002-a124-back');
    expect(lookup).toHaveBeenCalledWith(['opaque-player-hash']);
  });

  it('uses a stable back-sprite hash when no Quiz assignment exists', () => {
    const lookup = vi.fn(() => new Map<string, string>());
    const enricher = new CinemaCharacterEnricher(backIds, lookup);
    const first = enricher.decorate(snapshot(['new-viewer']), 1_000);
    const second = enricher.decorate(snapshot(['new-viewer']), 2_000);
    expect(backIds).toContain(first.audience.slots[0]?.spriteId);
    expect(second.audience.slots[0]?.spriteId).toBe(first.audience.slots[0]?.spriteId);
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it('reads the shared cache each render so a changed character can appear immediately', () => {
    const lookup = vi.fn(() => new Map([['player', 'removed-character']]));
    const enricher = new CinemaCharacterEnricher(backIds, lookup);
    const first = enricher.decorate(snapshot(['player']), 1_000);
    expect(backIds).toContain(first.audience.slots[0]?.spriteId);
    enricher.decorate(snapshot(['player']), 5_999);
    expect(lookup).toHaveBeenCalledTimes(2);
    enricher.decorate(snapshot(['player']), 6_000);
    expect(lookup).toHaveBeenCalledTimes(3);
  });

  it('queries only the first 50 occupied slots', () => {
    const lookup = vi.fn((_playerIds: string[]) => new Map<string, string>());
    const enricher = new CinemaCharacterEnricher(backIds, lookup);
    enricher.decorate(snapshot(Array.from({ length: 70 }, (_, index) => `player-${index}`)), 1_000);
    expect(lookup.mock.calls[0]?.[0]).toHaveLength(50);
  });

  it('keeps the sprite of seated viewers when others leave, join or change order', () => {
    const lookup = vi.fn(() => new Map<string, string>());
    const enricher = new CinemaCharacterEnricher(backIds, lookup);
    const spriteOf = (view: CinemaSnapshot, playerId: string) => view.audience.slots.find((slot) => slot.playerId === playerId)?.spriteId;
    const first = enricher.decorate(snapshot(['a', 'b', 'c']), 1_000);
    const later = enricher.decorate(snapshot(['newcomer', 'c', 'b']), 6_000);
    expect(spriteOf(later, 'b')).toBe(spriteOf(first, 'b'));
    expect(spriteOf(later, 'c')).toBe(spriteOf(first, 'c'));
    expect(new Set(later.audience.slots.map((slot) => slot.spriteId)).size).toBe(3);
  });

  it('still switches a seated viewer to a newly assigned character', () => {
    let assigned = new Map<string, string>();
    const enricher = new CinemaCharacterEnricher(backIds, () => assigned);
    const before = enricher.decorate(snapshot(['a']), 1_000).audience.slots[0]?.spriteId;
    const target = backIds.find((id) => id !== before)!;
    assigned = new Map([['a', target.replace(/-back$/, '')]]);
    expect(enricher.decorate(snapshot(['a']), 2_000).audience.slots[0]?.spriteId).toBe(target);
  });
});
