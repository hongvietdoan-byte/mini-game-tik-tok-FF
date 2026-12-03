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

/** Adds back-facing character IDs to at most 50 occupied seats, caching DB reads for 5 s. */
export class CinemaCharacterEnricher {
  private cache: { updatedAtMs: number; playerIds: string[]; assignments: ReadonlyMap<string, string> } | null = null;
  private readonly backIds = new Set<string>();
  private readonly backIdByCharacterId = new Map<string, string>();

  constructor(private readonly backSpriteIds: readonly string[], private readonly lookup: CharacterLookup) {
    for (const backId of backSpriteIds) {
      this.backIds.add(backId);
      this.backIdByCharacterId.set(backId.replace(/-back$/, ''), backId);
    }
  }

  decorate(snapshot: CinemaSnapshot, nowMs: number): CinemaSnapshot {
    const slots = snapshot.audience.slots.slice(0, 50);
    if (!slots.length || !this.backSpriteIds.length) return snapshot;
    const playerIds = slots.flatMap((slot) => slot.playerId ? [slot.playerId] : []);
    const samePlayers = this.cache?.playerIds.length === playerIds.length
      && this.cache.playerIds.every((playerId, index) => playerId === playerIds[index]);
    if (!this.cache || !samePlayers || nowMs - this.cache.updatedAtMs >= 5_000) {
      this.cache = { updatedAtMs: nowMs, playerIds: [...playerIds], assignments: playerIds.length ? this.lookup(playerIds) : new Map() };
    }

    const used = new Set<string>();
    const enriched = slots.map((slot) => {
      const playerKey = slot.playerId ?? slot.slotId;
      const characterId = slot.playerId ? this.cache!.assignments.get(slot.playerId) : undefined;
      const preferred = characterId ? this.backIdByCharacterId.get(characterId.replace(/-back$/, '')) : undefined;
      const start = preferred && this.backIds.has(preferred)
        ? this.backSpriteIds.indexOf(preferred)
        : stableHash(playerKey) % this.backSpriteIds.length;
      let spriteId = this.backSpriteIds[start]!;
      for (let offset = 0; offset < this.backSpriteIds.length; offset += 1) {
        const candidate = this.backSpriteIds[(start + offset) % this.backSpriteIds.length]!;
        if (!used.has(candidate)) { spriteId = candidate; break; }
      }
      used.add(spriteId);
      return { ...slot, spriteId };
    });
    return {
      ...snapshot,
      audience: {
        ...snapshot.audience,
        slots: [...enriched, ...snapshot.audience.slots.slice(50)],
      },
    };
  }
}
