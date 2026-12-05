import {
  assignCharacter,
  createAudienceState,
  createSlots,
  hydrateAudienceState,
  onPlayerJoined,
  type AudienceState,
  type Slot,
} from '@quiz/audience-engine';
import type { AudienceView, LeaderboardEntry, OptionId } from '@quiz/contracts';
import type { Store } from '@quiz/persistence';

export const DEFAULT_CHARACTER_POOL = Array.from({ length: 12 }, (_, i) => `chibi-${String(i + 1).padStart(2, '0')}`);

/** Shared player → latest chibi cache for Quiz and Cinema consumers. */
export class Audience {
  private readonly characters = new Map<string, string>();
  private readonly missingCharacters = new Set<string>();

  constructor(private readonly store: Pick<Store, 'latestCharacterOf'>) {}

  getCharacter(playerId: string): string | undefined {
    return this.characters.get(playerId);
  }

  rememberCharacter(playerId: string, characterId: string): void {
    this.characters.set(playerId, characterId);
    this.missingCharacters.delete(playerId);
  }

  /** Batch-load misses once; later lookups are direct Map reads until an assignment changes. */
  latestCharacters(playerIds: readonly string[]): ReadonlyMap<string, string> {
    const missing = [...new Set(playerIds)].filter((playerId) =>
      !this.characters.has(playerId) && !this.missingCharacters.has(playerId));
    if (missing.length) {
      const assignments = this.store.latestCharacterOf(missing);
      for (const playerId of missing) this.missingCharacters.add(playerId);
      for (const [playerId, characterId] of assignments) {
        this.characters.set(playerId, characterId);
        this.missingCharacters.delete(playerId);
      }
    }
    const result = new Map<string, string>();
    for (const playerId of playerIds) {
      const characterId = this.characters.get(playerId);
      if (characterId) result.set(playerId, characterId);
    }
    return result;
  }

  get size(): number {
    return this.characters.size;
  }
}

/**
 * Vỏ có hiệu ứng quanh audience-engine (thuần): giữ trạng thái 30 ghế của vòng hiện tại,
 * gán nhân vật (lưu DB, không random lại), xếp ghế theo điểm ở REVEAL và dựng AudienceView công khai.
 * Ghi DB theo lô (flush) — không ghi theo từng bình luận.
 */
export class AudienceManager {
  private readonly slots: Slot[] = createSlots(6, 5);
  private state: AudienceState | null = null;
  private roundId: string | null = null;
  private chars = new Map<string, string>();
  /** Character ids already used; bounded by the small configured pool, unlike the audience map. */
  private assignedCharacterIds = new Set<string>();
  private names = new Map<string, string>();
  private joined = 0;
  private lobbyReservation = false;
  /** Khoá gán nhân vật tạm ở sảnh (chưa có roundId); nhân vật này được giữ khi vào vòng. */
  private lobbyKey: string | null = null;
  /** Người đã vào vòng (ngồi hoặc chờ) — tránh dò tuyến tính hàng chờ ở mỗi đáp án. */
  private known = new Set<string>();
  /** Stable first-join positions, maintained as players register. */
  private joinOrderIndices = new Map<string, number>();
  /** Compact recovery order for visible seats; the full audience order stays out of snapshots. */
  private seatOrderIndices = new Map<string, number>();
  /** Latest throne holder; when they lose it, they rejoin the FIFO queue. */
  private throneHolderId: string | null = null;
  private warnedUnacceptedRankedPlayer = false;
  private dirty = false;
  private lastFlushAtMs = 0;
  private answersCache: { qid: string; answers: Map<string, OptionId> } | null = null;

  constructor(
    private readonly store: Store,
    private readonly pool: readonly string[],
    private readonly seed: number,
    private readonly sharedAudience: Audience = new Audience(store),
  ) {}

  get active() {
    return this.state !== null;
  }

  get occupiedSeats() {
    return this.state ? Object.values(this.state.seats).filter((occupant) => occupant !== null).length : 0;
  }

  get totalPlayers() {
    return this.joined;
  }

  /** Temporary seats are kept in memory until the preselected round actually starts. */
  openLobby() {
    this.roundId = null;
    this.state = createAudienceState(this.slots);
    this.throneHolderId = null;
    this.chars.clear();
    this.assignedCharacterIds.clear();
    this.names.clear();
    this.known.clear();
    this.joinOrderIndices.clear();
    this.seatOrderIndices.clear();
    this.joined = 0;
    this.answersCache = null;
    this.dirty = false;
    this.lastFlushAtMs = 0;
    this.lobbyReservation = true;
    this.lobbyKey = null;
  }

  onLobbyKeyword(playerId: string, displayName: string, now: number): boolean {
    if (!this.state || !this.lobbyReservation) return false;
    return this.join(playerId, displayName, now, false);
  }

  /** Vòng mới: 30 ghế trống bên dưới ngai. Gọi TRONG transaction của ROUND_STARTED. */
  startRound(roundId: string, now: number) {
    this.throneHolderId = null;
    if (this.state && this.lobbyReservation) {
      this.roundId = roundId;
      this.lobbyReservation = false;
      // Only seated players have a character in the public lobby snapshot.
      // Waitlisted players get one lazily if they are seated later.
      for (const playerId of this.visiblePlayerIds()) {
        // Giữ nhân vật người xem đã thấy ở sảnh để không bị đổi hình khi vào vòng.
        const cached = this.chars.get(playerId);
        const proposed = cached ?? assignCharacter(playerId, roundId, this.pool, this.seed, [...this.assignedCharacterIds]);
        const assigned = this.store.assignCharacter(roundId, playerId, proposed, now);
        this.rememberCharacter(playerId, assigned);
        this.assignedCharacterIds.add(assigned);
      }
      this.store.saveAudienceState(roundId, this.state.rotationId, this.compactState(), now);
      this.dirty = false;
      this.lastFlushAtMs = now;
      return;
    }
    this.roundId = roundId;
    this.state = createAudienceState(this.slots);
    this.chars.clear();
    this.assignedCharacterIds.clear();
    this.names.clear();
    this.known.clear();
    this.joinOrderIndices.clear();
    this.seatOrderIndices.clear();
    this.joined = 0;
    this.answersCache = null;
    this.store.saveAudienceState(roundId, this.state.rotationId, this.compactState(), now);
    this.dirty = false;
    this.lastFlushAtMs = now;
    this.lobbyReservation = false;
  }

  /** Khôi phục sau khởi động lại / reload: ghế và nhân vật lấy đúng từ DB. */
  load(roundId: string, now = Date.now()) {
    this.lobbyReservation = false;
    this.throneHolderId = null;
    this.roundId = roundId;
    const savedState = this.store.loadAudienceState<Partial<AudienceState> & { seatOrder?: string[] }>(roundId);
    let repairedState = false;
    if (savedState?.seats && typeof savedState.seats === 'object') {
      const hydrated = hydrateAudienceState({
        rotationId: Number.isInteger(savedState.rotationId) ? savedState.rotationId! : 0,
        seats: savedState.seats,
        queue: [],
        lastActiveAt: {},
        joinOrder: [],
      });
      const currentSlotIds = this.slots.map((slot) => slot.slotId).sort();
      const savedSlotIds = Object.keys(hydrated.seats).sort();
      this.state = currentSlotIds.length === savedSlotIds.length && currentSlotIds.every((id, index) => id === savedSlotIds[index])
        ? hydrated
        : this.migrateToThroneSeats(hydrated);
      repairedState = this.state !== hydrated;
    } else {
      this.state = createAudienceState(this.slots);
      repairedState = true;
    }
    const roundPlayers = this.store.roundPlayerJoinOrder(roundId);
    const seatedBeforeRepair = new Set(this.visiblePlayerIds());
    for (const player of roundPlayers) {
      if (seatedBeforeRepair.has(player.playerId) || this.occupiedSeats >= this.slots.length) continue;
      this.state = onPlayerJoined(this.state, player.playerId, player.joinedAtMs).state;
      seatedBeforeRepair.add(player.playerId);
      repairedState = true;
    }
    const seatedIds = new Set(this.visiblePlayerIds());
    const playerOrder = new Set<string>();
    const lastActiveAt: Record<string, number> = {};
    const queue: string[] = [];
    for (const player of roundPlayers) {
      if (playerOrder.has(player.playerId)) continue;
      playerOrder.add(player.playerId);
      lastActiveAt[player.playerId] = player.joinedAtMs;
      if (!seatedIds.has(player.playerId)) queue.push(player.playerId);
    }
    // Read older full snapshots once so participants not yet written to round_players
    // survive migration. New snapshots contain only rotationId and seats.
    const legacyQueue = [
      ...this.state.queue,
      ...(Array.isArray(savedState?.queue) ? savedState.queue : []),
    ];
    for (const playerId of legacyQueue) {
      if (playerOrder.has(playerId) || seatedIds.has(playerId)) continue;
      playerOrder.add(playerId);
      queue.push(playerId);
      const previousActivity = savedState?.lastActiveAt?.[playerId];
      if (Number.isFinite(previousActivity)) lastActiveAt[playerId] = previousActivity!;
    }
    const legacyJoinOrder = Array.isArray(savedState?.joinOrder) ? savedState.joinOrder : [];
    for (const playerId of legacyJoinOrder) {
      if (playerOrder.has(playerId) || !seatedIds.has(playerId)) continue;
      playerOrder.add(playerId);
      const previousActivity = savedState?.lastActiveAt?.[playerId];
      if (Number.isFinite(previousActivity)) lastActiveAt[playerId] = previousActivity!;
    }
    const restoredJoinOrder = [...playerOrder];
    for (const slot of this.orderedSlots()) {
      const playerId = this.state.seats[slot.slotId]?.playerId;
      if (!playerId || playerOrder.has(playerId)) continue;
      playerOrder.add(playerId);
      restoredJoinOrder.push(playerId);
      const previousActivity = savedState?.lastActiveAt?.[playerId];
      lastActiveAt[playerId] = Number.isFinite(previousActivity) ? previousActivity! : now;
    }
    this.state = { ...this.state, queue, joinOrder: restoredJoinOrder, lastActiveAt };
    this.dirty = repairedState;
    this.lastFlushAtMs = now;
    this.chars = this.store.characterAssignments(roundId);
    for (const [playerId, characterId] of this.chars) this.sharedAudience.rememberCharacter(playerId, characterId);
    this.assignedCharacterIds = new Set(this.chars.values());
    const joinOrder = this.state.joinOrder ?? [];
    const ids = [...Object.values(this.state.seats).flatMap((o) => (o ? [o.playerId] : []))];
    const orderedKnown = [...new Set([...joinOrder, ...ids, ...this.state.queue])];
    this.known = new Set(orderedKnown);
    this.joinOrderIndices = new Map(orderedKnown.map((playerId, index) => [playerId, index]));
    this.seatOrderIndices = new Map((Array.isArray(savedState?.seatOrder) ? savedState.seatOrder : [])
      .filter((playerId, index, all) => seatedIds.has(playerId) && all.indexOf(playerId) === index)
      .map((playerId, index) => [playerId, index]));
    this.names = this.store.displayNames(orderedKnown);
    // Queue entries are not rendered individually. Repair only visible seats;
    // Top 10 and throne characters are repaired on demand by characterOf().
    for (const playerId of ids) {
      if (this.chars.has(playerId)) continue;
      const assigned = this.assignRoundCharacter(playerId, now);
      this.rememberCharacter(playerId, assigned);
      console.warn('Missing character assignment repaired from saved audience order.', { roundId, playerId, characterId: assigned });
    }
    this.joined = this.known.size;
    this.answersCache = null;
  }

  characterOf(playerId: string, now = Date.now()): string | undefined {
    return this.chars.get(playerId) ?? this.repairCharacter(playerId, now);
  }

  /** Shared with Store's active comment batch so it can answer assignment lookups from RAM. */
  commentBatchCharacterCache(): Map<string, string> {
    return this.chars;
  }

  /** Persist the first accepted answer's assignment inside the answer transaction. */
  persistRoundCharacter(playerId: string, now: number): string | undefined {
    if (!this.roundId || !this.state || !Object.values(this.state.seats).some((occupant) => occupant === null)) return undefined;
    const existing = this.chars.get(playerId);
    if (existing) return existing;
    const proposed = assignCharacter(playerId, this.roundId, this.pool, this.seed, [...this.assignedCharacterIds]);
    const assigned = this.store.assignCharacter(this.roundId, playerId, proposed, now);
    this.rememberCharacter(playerId, assigned);
    this.assignedCharacterIds.add(assigned);
    return assigned;
  }

  /** Stable registration order used by the throne tie-break, including lobby arrivals. */
  joinOrderIndex(playerId: string): number {
    return this.joinOrderIndices.get(playerId) ?? Number.MAX_SAFE_INTEGER;
  }

  registrationOrder(): string[] {
    return [...(this.state?.joinOrder ?? [])];
  }

  /** Persist only players that are about to appear in a public ranked view. */
  ensureRoundCharacters(playerIds: readonly string[], now: number) {
    if (!this.roundId) return;
    for (const playerId of playerIds)
      if (!this.chars.has(playerId)) this.assignRoundCharacter(playerId, now);
  }

  updateDisplayName(playerId: string, displayName: string): boolean {
    if (!this.names.has(playerId)) return false;
    if (this.names.get(playerId) === displayName) return false;
    this.names.set(playerId, displayName);
    return true;
  }

  visiblePlayerIds(): string[] {
    if (!this.state) return [];
    return Object.values(this.state.seats).flatMap((occupant) => occupant ? [occupant.playerId] : []);
  }

  seatForPlayer(playerId: string): { slotId: string; rowIndex: number; seatIndex: number } | null {
    if (!this.state) return null;
    for (const slot of this.slots)
      if (this.state.seats[slot.slotId]?.playerId === playerId)
        return { slotId: slot.slotId, rowIndex: slot.rowIndex, seatIndex: slot.seatIndex };
    return null;
  }

  endRound() {
    this.state = null;
    this.roundId = null;
    this.lobbyReservation = false;
    this.joinOrderIndices.clear();
  }

  /**
   * Gọi sau MỖI đáp án được chấp nhận. Người mới → ghế trống gần sân khấu nhất hoặc hàng chờ; gán nhân vật lần đầu.
   * @returns true nếu bố cục ghế đổi (cần phát AUDIENCE_UPDATED).
   */
  onAccepted(playerId: string, displayName: string, now: number): boolean {
    if (!this.state || !this.roundId) return false;
    return this.join(playerId, displayName, now, true);
  }

  private join(playerId: string, displayName: string, now: number, persistCharacter: boolean): boolean {
    const state = this.state;
    if (!state) return false;
    if (this.known.has(playerId)) {
      // Đường nóng: chỉ cập nhật mốc hoạt động (trạng thái do manager sở hữu riêng, không chia sẻ).
      state.lastActiveAt[playerId] = now;
      if (this.names.has(playerId)) this.names.set(playerId, displayName);
      return false;
    }
    const hasVacantSeat = Object.values(state.seats).some((occupant) => occupant === null);
    if (hasVacantSeat) {
      const t = onPlayerJoined(state, playerId, now);
      this.state = t.state;
    } else {
      // The audience-engine reducer copies the full serializable state for pure callers.
      // Once every seat is occupied, the server-owned queue can append in place: this
      // state is private to AudienceManager and is persisted later by flush().
      state.queue.push(playerId);
      state.lastActiveAt[playerId] = now;
      state.joinOrder.push(playerId);
    }
    this.known.add(playerId);
    this.joinOrderIndices.set(playerId, this.joinOrderIndices.size);
    this.joined += 1;
    this.names.set(playerId, displayName);
    if (persistCharacter && this.roundId && hasVacantSeat) {
      const cached = this.chars.get(playerId);
      const proposed = cached ?? assignCharacter(playerId, this.roundId, this.pool, this.seed, [...this.assignedCharacterIds]);
      const assigned = cached ?? this.store.assignCharacter(this.roundId, playerId, proposed, now);
      this.rememberCharacter(playerId, assigned);
      this.assignedCharacterIds.add(assigned);
    } else if (this.lobbyReservation && hasVacantSeat && !this.chars.has(playerId)) {
      // Sảnh chưa có roundId: gán tạm trong RAM (không ghi DB) để mỗi người có nhân vật riêng.
      this.lobbyKey ??= `lobby-${Math.floor(now)}`;
      const assigned = assignCharacter(playerId, this.lobbyKey, this.pool, this.seed, [...this.assignedCharacterIds]);
      this.rememberCharacter(playerId, assigned);
      this.assignedCharacterIds.add(assigned);
    }
    this.dirty ||= hasVacantSeat;
    // LOBBY also displays the waiting count, so every new participant changes
    // the public audience view even when all 30 seats are already occupied.
    return true;
  }

  /** Select the round Top 30 at REVEAL, with the throne holder represented only on the throne. */
  reorderByRank(
    ranked: readonly Pick<LeaderboardEntry, 'playerId' | 'score' | 'correctCount'>[],
    throneHolderId: string | null = null,
    now = Date.now(),
  ): boolean {
    if (!this.state || !this.roundId) return false;
    const previous = this.state;
    const currentlySeated = new Set(this.visiblePlayerIds().filter((playerId) => playerId !== throneHolderId));
    const orderedSlots = this.orderedSlots();
    const nextSeats = { ...previous.seats };

    // Runtime already keeps standings sorted by score/correct-count/playerId.
    // Scan each tie range in place: a large boundary tie must not allocate an
    // array/Set proportional to the whole audience on every REVEAL.
    const selectedIds: string[] = [];
    let missingRankedIds: string[] = [];
    let missingRankedIdsComputed = false;
    const getMissingRankedIds = () => {
      if (!missingRankedIdsComputed) {
        // assignCharacter creates the round_players row for accepted round
        // participants. Avoid a full leaderboard Set when that invariant holds.
        if (ranked.length < this.known.size) {
          const rankedIds = new Set(ranked.map((entry) => entry.playerId));
          missingRankedIds = previous.joinOrder.filter((playerId) =>
            this.known.has(playerId) && playerId !== throneHolderId && !rankedIds.has(playerId));
        }
        missingRankedIdsComputed = true;
      }
      return missingRankedIds;
    };
    let zeroScoreFallbackProcessed = false;
    const rankRangeHasPlayer = (playerId: string, start: number, end: number) => {
      // rankPlayers uses JS string order as its final tie-break, including the
      // Unicode fallback in Runtime.rankRound, so ids are ordered inside a tie.
      let low = start;
      let high = end;
      while (low < high) {
        const middle = (low + high) >>> 1;
        const rankedId = ranked[middle]!.playerId;
        if (rankedId < playerId) low = middle + 1;
        else high = middle;
      }
      return low < end && ranked[low]!.playerId === playerId && this.known.has(playerId);
    };
    const processTieGroup = (start: number, end: number, rankedCount: number, extraIds: readonly string[] = []) => {
      const remaining = orderedSlots.length - selectedIds.length;
      const groupCount = rankedCount + extraIds.length;
      if (groupCount <= remaining) {
        // Materialize only a group that can fit in the remaining (<= 30) seats.
        const groupIds = extraIds.slice();
        for (let index = start; index < end; index += 1) {
          const playerId = ranked[index]!.playerId;
          if (playerId !== throneHolderId && this.known.has(playerId)) groupIds.push(playerId);
        }
        groupIds.sort((a, b) =>
          Number(currentlySeated.has(b)) - Number(currentlySeated.has(a)) ||
          this.seatOrderIndex(a) - this.seatOrderIndex(b) ||
          (a < b ? -1 : a > b ? 1 : 0),
        );
        selectedIds.push(...groupIds);
        return false;
      }

      const extraSet = extraIds.length ? new Set(extraIds) : null;
      const isBoundaryMember = (playerId: string) =>
        (extraSet?.has(playerId) ?? false) || rankRangeHasPlayer(playerId, start, end);
      const takeBoundaryMember = (playerId: string) => {
        if (selectedIds.length >= orderedSlots.length || playerId === throneHolderId || !isBoundaryMember(playerId) || selectedIds.includes(playerId)) return;
        selectedIds.push(playerId);
      };
      const seatedInBoundary = this.visiblePlayerIds()
        .filter(isBoundaryMember)
        .sort((a, b) => this.seatOrderIndex(a) - this.seatOrderIndex(b));
      for (const playerId of seatedInBoundary) takeBoundaryMember(playerId);
      for (const playerId of previous.queue) {
        if (selectedIds.length >= orderedSlots.length) break;
        takeBoundaryMember(playerId);
      }
      // Keep deterministic recovery behavior if a legacy state has an accepted
      // participant in joinOrder but in neither a seat nor the queue.
      if (selectedIds.length < orderedSlots.length) {
        for (const playerId of previous.joinOrder) {
          if (selectedIds.length >= orderedSlots.length) break;
          takeBoundaryMember(playerId);
        }
      }
      return true;
    };
    let cursor = 0;
    while (cursor < ranked.length && selectedIds.length < orderedSlots.length) {
      const first = ranked[cursor]!;
      const score = first.score;
      const correctCount = first.correctCount;
      const start = cursor;
      if (score < 0 && !zeroScoreFallbackProcessed) {
        zeroScoreFallbackProcessed = true;
        if (processTieGroup(0, 0, 0, getMissingRankedIds())) break;
      }
      let rankedCount = 0;
      while (cursor < ranked.length) {
        const entry = ranked[cursor]!;
        if (!Number.isFinite(entry.score) || !Number.isFinite(entry.correctCount))
          throw new TypeError('Điểm và số câu đúng phải là số hữu hạn.');
        if (entry.correctCount < 0) throw new TypeError('Số câu đúng không được âm.');
        if (entry.score !== score || entry.correctCount !== correctCount) break;
        if (!this.known.has(entry.playerId)) {
          if (!this.warnedUnacceptedRankedPlayer) {
            console.warn('Bỏ qua người chơi trong bảng xếp hạng chưa được chấp nhận vào audience.');
            this.warnedUnacceptedRankedPlayer = true;
          }
        } else if (entry.playerId !== throneHolderId) {
          rankedCount += 1;
        }
        cursor += 1;
      }
      const end = cursor;
      let extraIds: readonly string[] = [];
      if (score === 0 && correctCount === 0 && !zeroScoreFallbackProcessed) {
        extraIds = getMissingRankedIds();
        zeroScoreFallbackProcessed = true;
      }
      if (processTieGroup(start, end, rankedCount, extraIds)) break;
    }
    if (selectedIds.length < orderedSlots.length && !zeroScoreFallbackProcessed) {
      zeroScoreFallbackProcessed = true;
      processTieGroup(0, 0, 0, getMissingRankedIds());
    }

    // A queue player can become visible only after this ranking pass. Assign
    // their durable character before the next public snapshot instead of
    // repairing it while rendering (which hides a missed seat transition).
    for (const playerId of selectedIds)
      if (!this.chars.has(playerId)) this.assignRoundCharacter(playerId, now);

    const selected = new Set(selectedIds);
    for (let index = 0; index < orderedSlots.length; index += 1) {
      const slotId = orderedSlots[index]!.slotId;
      const playerId = selectedIds[index];
      nextSeats[slotId] = playerId && selected.has(playerId) ? { playerId, pinned: false } : null;
    }

    // Waiting players remain FIFO. Promote selected ids out of that queue, then
    // append players leaving seats (and the former throne holder) at its tail.
    let nextQueue = previous.queue;
    let filteredQueue: string[] | null = null;
    for (let index = 0; index < previous.queue.length; index += 1) {
      const playerId = previous.queue[index]!;
      const remove = selected.has(playerId) || playerId === throneHolderId;
      if (remove) {
        if (!filteredQueue) filteredQueue = previous.queue.slice(0, index);
      } else if (filteredQueue) {
        filteredQueue.push(playerId);
      }
    }
    if (filteredQueue) nextQueue = filteredQueue;

    const leaving = new Set<string>();
    for (const occupant of Object.values(previous.seats)) {
      if (occupant && occupant.playerId !== throneHolderId && !selected.has(occupant.playerId))
        leaving.add(occupant.playerId);
    }
    const previousThroneHolderId = this.throneHolderId;
    if (previousThroneHolderId && previousThroneHolderId !== throneHolderId && !selected.has(previousThroneHolderId))
      leaving.add(previousThroneHolderId);
    if (leaving.size) {
      const departingIds = [...leaving]
        .filter((playerId) => this.known.has(playerId) && playerId !== throneHolderId && !previous.queue.includes(playerId))
        .sort((a, b) => this.joinOrderIndex(a) - this.joinOrderIndex(b) || (a < b ? -1 : a > b ? 1 : 0));
      if (departingIds.length) {
        if (nextQueue === previous.queue) nextQueue = [...previous.queue];
        nextQueue.push(...departingIds);
      }
    }

    const seatsChanged = this.slots.some((slot) =>
      previous.seats[slot.slotId]?.playerId !== nextSeats[slot.slotId]?.playerId ||
      previous.seats[slot.slotId]?.pinned !== nextSeats[slot.slotId]?.pinned);
    const changed = seatsChanged || nextQueue !== previous.queue;
    this.throneHolderId = throneHolderId;
    if (changed) this.state = { ...previous, seats: nextSeats, queue: nextQueue };
    this.seatOrderIndices = new Map(selectedIds.map((playerId, index) => [playerId, index]));
    if (seatsChanged) this.dirty = true;
    return changed;
  }

  /** Ghi trạng thái nếu có thay đổi (gọi trong transaction của mỗi lần chuyển trạng thái hoặc theo nhịp). */
  shouldFlushAtBeat(now: number) {
    return !!this.state && !!this.roundId && (this.dirty || now - this.lastFlushAtMs >= 10_000);
  }

  flush(now: number, phaseProfile?: string, force = false) {
    if ((!this.dirty && !force) || !this.state || !this.roundId) return;
    const profile = process.env.QUIZ_BENCH_PROFILE_STEPS === '1';
    const startedAt = profile ? performance.now() : 0;
    const jsonBytes = this.store.saveAudienceState(this.roundId, this.state.rotationId, this.compactState(), now);
    if (profile) {
      const durationMs = performance.now() - startedAt;
      console.log(`[bench-audience-flush] phase=${phaseProfile ?? 'unknown'} jsonBytes=${jsonBytes} durationMs=${durationMs.toFixed(2)}`);
    }
    this.dirty = false;
    this.lastFlushAtMs = now;
  }

  private compactState() {
    if (!this.state) throw new Error('Audience state is not initialized.');
    const seatOrder = this.orderedSlots().flatMap((slot) => {
      const playerId = this.state!.seats[slot.slotId]?.playerId;
      return playerId ? [playerId] : [];
    });
    return { rotationId: this.state.rotationId, seats: this.state.seats, seatOrder };
  }

  private seatOrderIndex(playerId: string) {
    return this.seatOrderIndices.get(playerId) ?? this.joinOrderIndex(playerId);
  }

  private orderedSlots(): Slot[] {
    const seatsPerRow = new Map<number, number>();
    for (const slot of this.slots) seatsPerRow.set(slot.rowIndex, Math.max(seatsPerRow.get(slot.rowIndex) ?? 0, slot.seatIndex + 1));
    return [...this.slots].sort((a, b) => {
      if (a.rowIndex !== b.rowIndex) return b.rowIndex - a.rowIndex;
      const center = ((seatsPerRow.get(a.rowIndex) ?? 1) - 1) / 2;
      return Math.abs(a.seatIndex - center) - Math.abs(b.seatIndex - center) ||
        a.seatIndex - b.seatIndex || a.slotId.localeCompare(b.slotId);
    });
  }

  /**
   * Dựng view công khai. `revealedQid` khác null (sau khi công bố) → kèm đúng/sai của người đang ngồi cho câu đó.
   * Không bao giờ chứa playerId.
   */
  view(
    revealed: { qid: string; correctOptionId: OptionId } | null,
    now = Date.now(),
    hiddenPlayerIds: readonly string[] = [],
    answeredPlayerIds?: ReadonlySet<string>,
    correctPlayerIds?: ReadonlySet<string>,
  ): AudienceView | null {
    if (!this.state) return null;
    const hidden = new Set(hiddenPlayerIds);
    let answers: Map<string, OptionId> | null = null;
    if (revealed && (!answeredPlayerIds || !correctPlayerIds)) {
      if (this.answersCache?.qid !== revealed.qid)
        this.answersCache = { qid: revealed.qid, answers: this.store.answersForQuestion(revealed.qid) };
      answers = this.answersCache.answers;
    }
    const seats = this.slots.map((slot) => {
      const storedOccupant = this.state!.seats[slot.slotId] ?? null;
      // Keep a defensive rendering guard; normal REVEAL reconciliation has already
      // removed the holder from both the seat list and the queue.
      const occ = storedOccupant && !hidden.has(storedOccupant.playerId) ? storedOccupant : null;
      return {
        slotId: slot.slotId,
        rowIndex: slot.rowIndex,
        seatIndex: slot.seatIndex,
        x: slot.x,
        y: slot.y,
        scale: slot.scale,
        depth: slot.depth,
        occupant: occ
          ? {
              safeDisplayName: this.names.get(occ.playerId) ?? 'Khán giả',
              characterId: this.characterOf(occ.playerId, now)!,
              pinned: occ.pinned,
              result: !revealed
                ? null
                : answeredPlayerIds && correctPlayerIds
                  ? !answeredPlayerIds.has(occ.playerId)
                    ? ('none' as const)
                    : correctPlayerIds.has(occ.playerId)
                      ? ('correct' as const)
                      : ('wrong' as const)
                  : answers!.has(occ.playerId)
                    ? answers!.get(occ.playerId) === revealed.correctOptionId
                      ? ('correct' as const)
                      : ('wrong' as const)
                    : ('none' as const),
            }
          : null,
      };
    });
    return { rotationId: this.state.rotationId, seats, queued: this.state.queue.length, total: this.joined };
  }

  private assignRoundCharacter(playerId: string, now: number): string {
    const roundId = this.roundId;
    if (!roundId) throw new Error('Không thể gán nhân vật bền khi chưa có vòng.');
    const cached = this.chars.get(playerId);
    if (cached) return cached;
    const proposed = assignCharacter(playerId, roundId, this.pool, this.seed, [...this.assignedCharacterIds]);
    const assigned = this.store.assignCharacter(roundId, playerId, proposed, now);
    this.rememberCharacter(playerId, assigned);
    this.assignedCharacterIds.add(assigned);
    return assigned;
  }

  /** Drop the old front row when restoring a 7×5 audience snapshot for the throne layout. */
  private migrateToThroneSeats(previous: AudienceState): AudienceState {
    const migrated = createAudienceState(this.slots);
    const queue = [...previous.queue];
    for (let row = 0; row < 7; row += 1) {
      for (let seat = 0; seat < 5; seat += 1) {
        const occupant = previous.seats[`row-${row}-seat-${seat}`] ?? null;
        if (!occupant) continue;
        if (row === 0) {
          queue.push(occupant.playerId);
          continue;
        }
        migrated.seats[`row-${row - 1}-seat-${seat}`] = { ...occupant };
      }
    }
    const present = new Set([
      ...Object.values(migrated.seats).flatMap((occupant) => occupant ? [occupant.playerId] : []),
      ...queue,
    ]);
    migrated.rotationId = previous.rotationId;
    migrated.queue = [...new Set(queue)];
    migrated.lastActiveAt = Object.fromEntries(Object.entries(previous.lastActiveAt).filter(([id]) => present.has(id)));
    migrated.joinOrder = (previous.joinOrder ?? []).filter((id, index, all) => present.has(id) && all.indexOf(id) === index);
    for (const id of [...Object.values(migrated.seats).flatMap((occupant) => occupant ? [occupant.playerId] : []), ...migrated.queue])
      if (!migrated.joinOrder.includes(id)) migrated.joinOrder.push(id);
    return migrated;
  }

  private repairCharacter(playerId: string, now: number): string | undefined {
    const wasKnown = this.known.has(playerId);
    if (this.roundId) {
      const assigned = this.assignRoundCharacter(playerId, now);
      this.rememberCharacter(playerId, assigned);
      this.known.add(playerId);
      this.joined = this.known.size;
      if (!wasKnown)
        console.warn('Missing character assignment repaired before public snapshot.', { roundId: this.roundId, playerId, characterId: assigned });
      return assigned;
    }
    if (this.lobbyReservation) {
      this.lobbyKey ??= `lobby-${Math.floor(now)}`;
      const assigned = assignCharacter(playerId, this.lobbyKey, this.pool, this.seed, [...this.assignedCharacterIds]);
      this.rememberCharacter(playerId, assigned);
      this.assignedCharacterIds.add(assigned);
      this.known.add(playerId);
      this.joined = this.known.size;
      if (!wasKnown)
        console.warn('Missing lobby character assignment repaired before public snapshot.', { playerId, characterId: assigned });
      return assigned;
    }
    throw new Error(`Audience player ${playerId} has no character assignment outside a round or lobby.`);
  }

  private rememberCharacter(playerId: string, characterId: string): void {
    this.chars.set(playerId, characterId);
    this.sharedAudience.rememberCharacter(playerId, characterId);
  }
}
