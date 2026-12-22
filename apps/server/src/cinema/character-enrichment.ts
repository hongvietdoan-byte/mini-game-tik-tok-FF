import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CinemaSnapshot } from '@quiz/contracts';

type CharacterLookup = (playerIds: string[]) => ReadonlyMap<string, string>;
type BackManifest = { characters?: { id?: unknown; front?: unknown }[] };

export function loadCinemaBackSpriteIds(assetsRoot?: string): string[] {
  if (!assetsRoot) return [];
  const manifestPath = join(assetsRoot, 'chibi-clean-back', 'manifest.json');
  try {
    if (!existsSync(manifestPath)) return [];
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as BackManifest;
    return (manifest.characters ?? [])
      .map((entry) => entry.id)
      .filter((id): id is string => typeof id === 'string' && id.endsWith('-back'));
  } catch {
    return [];
  }
}

function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/** Adds back-facing character IDs to at most 50 occupied seats using the shared Audience cache. */
export class CinemaCharacterEnricher {
  private readonly backIds = new Set<string>();
  private readonly backIdByCharacterId = new Map<string, string>();
  private readonly backIndexById = new Map<string, number>();
  /** Hình của người đang ngồi, để người khác vào/ra không làm họ đổi hình. */
  private seatedSprites = new Map<string, { preferred: string | undefined; spriteId: string }>();

  constructor(private readonly backSpriteIds: readonly string[], private readonly lookup: CharacterLookup) {
    for (const [index, backId] of backSpriteIds.entries()) {
      this.backIds.add(backId);
      this.backIdByCharacterId.set(backId.replace(/-back$/, ''), backId);
      this.backIndexById.set(backId, index);
    }
  }

  decorate(snapshot: CinemaSnapshot, _nowMs: number): CinemaSnapshot {
    const slots = snapshot.audience.slots.slice(0, 50);
    if (!slots.length || !this.backSpriteIds.length) return snapshot;
    const playerIds = slots.flatMap((slot) => slot.playerId ? [slot.playerId] : []);
    // Audience owns the RAM cache; read the current assignments each render so a chibi change
    // is visible immediately instead of waiting for a second 5-second cache to expire.
    const assignments = playerIds.length ? this.lookup(playerIds) : new Map<string, string>();

    const preferredOf = (playerId: string | null | undefined) => {
      const characterId = playerId ? assignments.get(playerId) : undefined;
      return characterId ? this.backIdByCharacterId.get(characterId.replace(/-back$/, '')) : undefined;
    };
    const kept = new Map<string, string>();
    const used = new Set<string>();
    for (const slot of slots) {
      const previous = slot.playerId ? this.seatedSprites.get(slot.playerId) : undefined;
      if (!previous || previous.preferred !== preferredOf(slot.playerId) || used.has(previous.spriteId)) continue;
      kept.set(slot.playerId!, previous.spriteId);
      used.add(previous.spriteId);
    }
    const seated = new Map<string, { preferred: string | undefined; spriteId: string }>();
    const enriched = slots.map((slot) => {
      const playerKey = slot.playerId ?? slot.slotId;
      const preferred = preferredOf(slot.playerId);
      const keptSpriteId = slot.playerId ? kept.get(slot.playerId) : undefined;
      if (keptSpriteId) {
        seated.set(slot.playerId!, { preferred, spriteId: keptSpriteId });
        return { ...slot, spriteId: keptSpriteId };
      }
      const start = preferred && this.backIds.has(preferred)
        ? this.backIndexById.get(preferred) ?? stableHash(playerKey) % this.backSpriteIds.length
        : stableHash(playerKey) % this.backSpriteIds.length;
      let spriteId = this.backSpriteIds[start]!;
      for (let offset = 0; offset < this.backSpriteIds.length; offset += 1) {
        const candidate = this.backSpriteIds[(start + offset) % this.backSpriteIds.length]!;
        if (!used.has(candidate)) { spriteId = candidate; break; }
      }
      used.add(spriteId);
      if (slot.playerId) seated.set(slot.playerId, { preferred, spriteId });
      return { ...slot, spriteId };
    });
    this.seatedSprites = seated;
    return {
      ...snapshot,
      audience: {
        ...snapshot.audience,
        slots: [...enriched, ...snapshot.audience.slots.slice(50)],
      },
    };
  }
}
