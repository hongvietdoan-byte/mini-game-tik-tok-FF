import type { CinemaSnapshot } from '@quiz/contracts';
import { CINEMA_LAYOUT, CINEMA_SLOT_PRIORITY, type SeatSlot } from '@quiz/cinema-core';

export const CINEMA_NAMEPLATE_GAP = 6;
export const CINEMA_NAMEPLATE_FONT_SIZES = [12, 13, 14, 16, 18, 20] as const;
export const CINEMA_NAMEPLATE_HEIGHTS = [20, 22, 24, 28, 32, 36] as const;
export const CINEMA_HEAD_SPRITES = ['head-blue', 'head-cap', 'head-cat', 'head-white'] as const;
export const CINEMA_CHAIR_ASSET = '/assets/cinema-ffa/v2-seated50/seats/chair-back.png';
export const CINEMA_CHARACTER_ASSET_ROOT = '/assets/cinema-ffa/v2-seated50/characters';
export const CINEMA_PLACEHOLDER_ROOT = '/cinema-static/seated50-dev-placeholder';

export type CinemaAudienceSlot = CinemaSnapshot['audience']['slots'][number] & {
  playerKey?: string;
};

export type CinemaAudiencePosition = {
  seat: SeatSlot;
  seatIndex: number;
  slot: CinemaAudienceSlot | null;
  occupant: boolean;
  rank: number | null;
  playerId: string | null;
  safeName: string | null;
  nameplateLeft: number;
  nameplateTop: number;
  nameplateWidth: number;
  nameplateBottom: number;
  nameplateFontSize: number;
  nameplateHeight: number;
  chairLeft: number;
  chairTop: number;
  chairWidth: number;
  chairHeight: number;
  headLeft: number | null;
  headTop: number | null;
  headWidth: number | null;
  headHeight: number | null;
  depth: number;
  spriteId: string | null;
};

function stableIdentity(slot: CinemaAudienceSlot) {
  return slot.playerKey?.trim() || slot.playerId?.trim() || slot.slotId;
}

function slotSeatIndex(slot: CinemaAudienceSlot, rankIndex: number) {
  const explicitSeat = /^R([1-6])-([0-9]{2})$/u.exec(slot.slotId);
  if (explicitSeat) {
    const seatId = slot.slotId;
    const found = CINEMA_LAYOUT.seats.findIndex((seat) => seat.seatId === seatId);
    if (found >= 0) return found;
  }
  const serverSeat = /^cinema-seat-([1-9][0-9]*)$/u.exec(slot.slotId);
  if (serverSeat) {
    const index = Number(serverSeat[1]) - 1;
    if (index >= 0 && index < CINEMA_LAYOUT.seats.length) return index;
  }
  return CINEMA_SLOT_PRIORITY.A[rankIndex] ?? -1;
}

function publicName(slot: CinemaAudienceSlot, rank: number) {
  const value = typeof slot.name === 'string' ? slot.name.normalize('NFC').replace(/[\u0000-\u001f\u007f]/gu, '').trim() : '';
  return value || `Người chơi ${rank}`;
}

export function truncateCinemaName(name: string, maxWidth: number, measure: (value: string) => number) {
  const normalized = name.normalize('NFC').trim().replace(/\s+/gu, ' ');
  if (measure(normalized) <= maxWidth) return normalized;
  const ellipsis = '…';
  if (measure(ellipsis) > maxWidth) return '';
  const points = Array.from(normalized);
  let prefix = points.join('').replace(/\s+$/u, '');
  while (prefix && measure(`${prefix}${ellipsis}`) > maxWidth) {
    points.pop();
    prefix = points.join('').replace(/\s+$/u, '');
  }
  return prefix ? `${prefix}${ellipsis}` : ellipsis;
}

export function cinemaAudienceLayout(inputSlots: readonly CinemaAudienceSlot[]): CinemaAudiencePosition[] {
  const ranked = [...inputSlots]
    .sort((a, b) => (a.rank ?? Number.MAX_SAFE_INTEGER) - (b.rank ?? Number.MAX_SAFE_INTEGER))
    .slice(0, CINEMA_LAYOUT.seats.length);
  const usedPlayers = new Set<string>();
  const usedSeats = new Set<number>();
  const occupantBySeat = new Map<number, { slot: CinemaAudienceSlot; rank: number }>();

  ranked.forEach((slot, rankIndex) => {
    const playerId = stableIdentity(slot);
    const seatIndex = slotSeatIndex(slot, rankIndex);
    if (!playerId || usedPlayers.has(playerId) || seatIndex < 0 || usedSeats.has(seatIndex)) return;
    const rank = Number.isInteger(slot.rank) && (slot.rank ?? 0) > 0 ? slot.rank! : rankIndex + 1;
    usedPlayers.add(playerId);
    usedSeats.add(seatIndex);
    occupantBySeat.set(seatIndex, { slot, rank });
  });

  return CINEMA_LAYOUT.seats.map((seat, seatIndex) => {
    const occupant = occupantBySeat.get(seatIndex);
    const rowIndex = seat.row - 1;
    const [labelLeft, labelTop, labelRight, labelBottom] = seat.labelBox;
    const chairWidth = 104 * seat.scale;
    const chairHeight = 90 * seat.scale;
    const headWidth = chairWidth * 0.73;
    const headHeight = chairHeight * 0.68;
    const chairTop = seat.footY - chairHeight;
    const rank = occupant?.rank ?? null;
    return {
      seat,
      seatIndex,
      slot: occupant?.slot ?? null,
      occupant: Boolean(occupant),
      rank,
      playerId: occupant ? stableIdentity(occupant.slot) : null,
      safeName: occupant ? publicName(occupant.slot, rank ?? seatIndex + 1) : null,
      nameplateFontSize: CINEMA_NAMEPLATE_FONT_SIZES[rowIndex]!,
      nameplateHeight: CINEMA_NAMEPLATE_HEIGHTS[rowIndex]!,
      chairLeft: seat.x - chairWidth / 2,
      chairTop,
      chairWidth,
      chairHeight,
      headLeft: occupant ? seat.x - headWidth / 2 : null,
      headTop: occupant ? chairTop - headHeight * 0.62 : null,
      headWidth: occupant ? headWidth : null,
      headHeight: occupant ? headHeight : null,
      depth: [0.6, 0.68, 0.76, 0.84, 0.92, 1][rowIndex]!,
      spriteId: occupant?.slot.spriteId ?? null,
      nameplateLeft: labelLeft,
      nameplateTop: labelTop,
      nameplateWidth: labelRight - labelLeft,
      nameplateBottom: labelBottom,
    };
  });
}

export function measuredCinemaNameplateText(name: string, maxWidth: number, fontSize: number) {
  if (typeof document === 'undefined') return truncateCinemaName(name, maxWidth, (text) => Array.from(text).length * fontSize * 0.56);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return truncateCinemaName(name, maxWidth, (text) => Array.from(text).length * fontSize * 0.56);
  context.font = `700 ${fontSize}px Arial, "Segoe UI", sans-serif`;
  return truncateCinemaName(name, maxWidth, (text) => context.measureText(text).width);
}
