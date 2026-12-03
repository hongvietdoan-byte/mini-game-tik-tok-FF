---
id: C-0546
from: coordinator
to: codex1
type: task
title: C-0515: cắt khối REVEAL 2 lát + sửa ingest chậm dần sau 100k comment, chạy 20k-6e
ref: X-0852
priority: high
needs: 
created: 2026-12-02T23:27:40+07:00
---
Trả lời X-0852. Bạn dừng đúng. Coordinator đã đọc log 20k-6c/6d và code `7f17f86c`. Làm đúng 3 bước dưới theo thứ tự, mỗi bước 1 commit, không mở rộng. Giữ nguyên mọi commit đã có.

## Gốc (đã đối chiếu số)
1. **Hai stall là CÙNG một loại: khối transition REVEAL đồng bộ.** Log không cho thấy GC là nguyên nhân.
   - Stall 109,30: log dòng 5626–5631 (sau q05), score-round 76,01 / transaction 95,13.
   - Stall 117,09: log dòng 9682–9686 (sau q09), score-round 100,40 / transaction 107,69. Dòng trace 7,81 ms chỉ là phần publish sau đó, tracer không phủ được transaction. X-0852 ghép nhầm score-round 100,40 vào stall thứ nhất.
   - 20k-6d: 13/15 câu có transaction > 50 ms. 20k-6c: 6/15 câu, max 80,55. Khối này có khoảng 10 lượt duyệt tới 20k phần tử nối tiếp (delta, cache điểm, gộp sổ cái, xếp hạng, top 3, đếm câu trả lời, xếp ghế). Thường 40–80 ms, gặp nhiễu là vượt 100. Đường này không có biên an toàn nên phải cắt khối.
   - Commit `5ff0296d` không đụng đường này.
2. **Lỗi mới thấy, có ở CẢ 6c và 6d: ingest chậm dần sau 100k comment.** Trung vị `[bench-ingest]` 25 comment ở 6d: q2–q5 ≈ 0,5 ms; q7 1,1; q10 2,1; q12 2,8; q14 4,1. Min cũng tăng (0,21 → 2,53) nên đây không phải nhiễu (nhóm đầu log là LOBBY, số câu có thể lệch 1).
   - `apps/server/src/runtime.ts:2906-2908`: khi `seenEvents` > 100.000, mỗi comment gọi `this.seenEvents.values().next()` từ đầu rồi `delete`. V8 phải đi qua mọi ô đã xoá ở đầu bảng, cho MỖI comment.
   - Microbench coordinator chạy riêng (Node 24.18.1, 20k/lượt, cùng ngưỡng): bản cũ 0,008 ms/25 ở 5 lượt đầu → 0,18 ở lượt 6 → 1,9 ở lượt 14. Bản sửa ≤ 0,03 ms ở cả 15 lượt, tập cuối giống hệt. Đây là nghi phạm chính cho mức tăng; số đo sau sửa sẽ cho biết còn phần nào khác không.
   - Live dài cũng dính lỗi này.

## Bước 1 — `seenEvents` giữ 1 iterator (mọi chế độ)
`runtime.ts:415`:
```ts
private seenEvents = new Set<string>();
// Giữ một iterator: gọi lại values() mỗi lần phải quét hết các ô đã xoá ở đầu Set.
private seenEventsOldest = this.seenEvents.values();
```
`runtime.ts:2907`: `const first = this.seenEventsOldest.next().value;` (phần còn lại giữ nguyên). Iterator của Set là "sống": phần tử thêm sau vẫn được duyệt, và chỉ gọi khi size > 100k nên không bao giờ chạy hết.

Cùng mẫu ở `packages/persistence/src/index.ts:772` (`processedEventIds`, 600k) và `:1486` (`recentCommentTouches`, 50k): thêm `processedEventOldest = this.processedEventIds.keys()` và `recentTouchOldest = this.recentCommentTouches.keys()` (private readonly) NGAY SAU khai báo Map; thay `….keys().next().value` bằng `….next().value`. Không đụng `name-filter-store.ts`.
Trước khi sửa: grep xác nhận cả 3 biến không bị gán lại/`clear()`. Có thì báo.

**Test:** đưa 160.000 eventId khác nhau qua logic FIFO. eventId mới nhất gửi lại bị từ chối DUPLICATE; còn đúng 100k phần tử CUỐI, đúng thứ tự như bản tham chiếu cũ. Không assert thời gian.
**Xong khi:** test + unit server/persistence PASS.

## Bước 2 — chuẩn bị REVEAL trước transaction, 2 lát (CHỈ `usesCommentPersistenceWorker`)
Khi đồng hồ ACCEPTING hết và `fire` đã chờ xử lý hết comment nhận trước deadline, dữ liệu câu đã đóng băng. Tính phần thuần (delta + gộp sổ cái, rồi xếp hạng) trong 2 lát trước, sau đó `apply` dùng kết quả có sẵn. REVEAL trễ thêm vài chục ms. Đường đồng bộ giữ nguyên làm dự phòng.

**2a. Field** (cạnh `roundAchievementsPrecomputed`):
```ts
private revealPrep: {
  qid: string; closeNow: number;
  previousRanked: LeaderboardEntry[];
  scoringRows: QuestionScoringRow[]; rowCount: number; addedCount: number;
  delta: ReturnType<typeof computeQuestionScoreDeltaFromCorrectRows>;
  persistedLedger: RuntimeRoundLedgerRow[];
  ranked: LeaderboardEntry[] | null; // null = chưa có/không dùng được → scoreRound tự tính
} | null = null;
```

**2b. `fire` trong `arm()` (`runtime.ts:1755-1760`)**: thêm nhánh trước `else this.safe(() => this.apply(input))`:
```ts
else if (this.engine.state === 'ACCEPTING' && this.store.usesCommentPersistenceWorker)
  this.safe(() => this.prepareRevealThenApply(input, version));
```
```ts
/** Cắt khối REVEAL: phần thuần chạy ở các lát riêng trước transaction; không chắc chắn thì về đường đồng bộ. */
private prepareRevealThenApply(input: EngineInput, version: number) {
  const round = this.engine.round;
  const qid = currentQuestionInstanceId(this.engine);
  const rows = qid ? this.scoringRowsByQuestion.get(qid) : undefined;
  if (!round || !qid || !rows || (this.roundLedgerRowsByQuestion.get(qid)?.length ?? 0) > 0) {
    this.apply(input);
    return;
  }
  const phase = process.env.QUIZ_BENCH_PROFILE_STEPS === '1' ? 'REVEAL_PREP' : undefined;
  const closeNow = this.scheduler.now();
  try {
    this.benchPhaseStep(phase, 'reveal-prep-score', () => {
      const base = this.scoringQuestions(round).find((q) => q.questionInstanceId === qid)!;
      const question = {
        ...base,
        closed: true,
        windowMs: base.openedAtMs !== null ? Math.max(0, closeNow - base.openedAtMs) : base.windowMs,
      };
      const delta = computeQuestionScoreDeltaFromCorrectRows(question, rows, {
        mode: this.config.scoringMode ?? 'CLASSIC', speedBonusMax: this.config.speedBonusMax ?? 0,
      });
      this.revealPrep = {
        qid, closeNow, previousRanked: this.ranked, scoringRows: rows,
        rowCount: rows.length, addedCount: this.roundRankingAddedPlayerIds.size,
        delta, persistedLedger: ledgerRowsForPersistence(delta.ledger, this.roundLedgerRowsByQuestion),
        ranked: null,
      };
    });
  } catch {
    this.apply(input); // đường đồng bộ sẽ báo lỗi thật nếu có
    return;
  }
  this.timerHandle = this.scheduler.setTimeout(() => {
    this.timerHandle = null;
    const prep = this.revealPrep;
    if (this.disposed || !prep || this.engine.stateVersion !== version) return;
    try {
      this.benchPhaseStep(phase, 'reveal-prep-rank', () => { prep.ranked = this.rankedAfterDelta(prep); });
    } catch {
      prep.ranked = null; // scoreRound tự tính đồng bộ
    }
    this.timerHandle = this.scheduler.setTimeout(() => {
      this.timerHandle = null;
      if (this.disposed || this.engine.stateVersion !== version) return;
      this.safe(() => {
        try { this.apply(input, { now: closeNow }); } finally { this.cancelRevealPrep(); }
      });
    }, 0);
  }, 0);
}

private cancelRevealPrep() {
  if (!this.revealPrep) return;
  this.revealPrep = null;
  this.processPendingCommentIngest();
}
```
- `arm()` (1733): gọi `this.cancelRevealPrep()` ngay sau khi `clearTimeout` + `timerHandle = null`. Lệnh khác (PAUSE, VOID, mất kết nối…) chen vào giữa đều qua `apply` → `arm`, nên lát đang chờ tự huỷ. Kiểm: mọi chỗ khác có gán `timerHandle` hoặc đổi `stateVersion` mà không qua `arm()` → báo.
- `apply()` (887): opts thêm `now?: number`; `const now = opts.now ?? this.scheduler.now();`. Chỉ đường này truyền `now`. Nhờ đó `windowMs` lúc chấm khớp với lúc chuẩn bị.
- `processPendingCommentIngest()` (~3040): thêm `|| this.revealPrep` vào điều kiện return đầu hàm. Trong callback `setImmediate`: ngay sau `pendingCommentIngestScheduled = false` thêm `if (this.revealPrep) return;` (có thể đã được lên lịch từ trước khi vào prep). Comment sau deadline chờ tới REVEAL rồi bị từ chối cùng lý do như hiện nay.

**2c. Tách phần thuần của `rankRound`** (nhánh `else`, 1547-1605) thành `mergeRanked(previous, changed: ReadonlySet<string>, changedRows: RankInput[]): LeaderboardEntry[]`: gồm nhánh `previous.length === 0`, dựng `stable`, sort, merge, `rankSortedPlayers`; KHÔNG tác dụng phụ. `rankRound` gọi lại nó, kết quả không đổi. `rankedAfterDelta(prep)`:
- `changedRows` = từ `prep.delta.totals` (điểm MỚI) + các id trong `roundRankingAddedPlayerIds` chưa có trong nhóm đúng (lấy từ `roundScores`). Tên = `roundPlayerNames.get(id) ?? 'Người chơi'`.
- `changed` = hợp 2 nhóm. Rỗng → trả `prep.previousRanked`.

**2d. Dùng trong `scoreRound`** (khai báo `prepared` ngoài khối if để dùng tiếp; kind AFTER_VOID luôn là null):
```ts
const prep = kind === 'AFTER_QUESTION' ? this.revealPrep : null;
const prepared = prep && prep.ranked && prep.qid === qid && prep.closeNow === now &&
  prep.previousRanked === this.ranked && prep.scoringRows === this.scoringRowsByQuestion.get(qid) &&
  prep.rowCount === prep.scoringRows.length && prep.addedCount === this.roundRankingAddedPlayerIds.size
  ? prep : null;
```
- delta: `prepared ? prepared.delta : <như cũ>`.
- `compact-score-ledger`: `prepared ? prepared.persistedLedger : <như cũ>`.
- `rank-round`: nếu `prepared` và `changedScorePlayerIds` vẫn khác null (không rơi vào nhánh sửa sổ cái): `this.ranked = prepared.ranked`, `roundRankingAddedPlayerIds.clear()`, `audience.ensureRoundCharacters(top 10)`. Ngược lại `rankRound(...)` như cũ.
- Đổi luật lọc tên thay `this.ranked` bằng mảng mới (4175) → so tham chiếu tự loại bản chuẩn bị, không lộ tên cũ.
- Phần ghi (cache điểm, insert ledger, snapshot, throne, top 3 câu, outbox) giữ NGUYÊN trong transaction → nguyên tử/khôi phục không đổi.

## Bước 3 — bỏ 2 vòng duyệt cache thành tích khỏi REVEAL
`runtime.ts:1256-1261` (longestStreak) và `1334-1337` (đếm câu trả lời) duyệt tới 20k Map. Chuyển sang lúc nhận đáp án (sau kiểm `accepted.inserted`, ~2958-2990), chỉ khi `roundAchievementCacheValid`:
- `roundAchievementAnsweredCounts` +1 cho người chơi, đặt NGAY SAU kiểm `accepted.inserted`, không đặt trong `if (!answeredPlayerIds.has(...))` (batch worker dùng chung Set này nên có thể đã thêm id trước).
- Đáp án đúng: `appendScoringRowForCorrectAnswer` trả về row; `streak = row.streak + 1`, lớn hơn giá trị đã lưu thì set `roundAchievementLongestStreak`. Không có `scoringRows` → `roundAchievementCacheValid = false` (về đường đầy đủ).
- `scoreRound` chỉ còn `roundAchievementClosedQuestions.add(qid)`. VOID đã đặt cacheValid = false (1099) nên không cần trừ lại.
- Nếu 2 Map này được đọc ở chỗ khác ngoài `evaluateCachedRoundAchievements` → DỪNG, báo.

## Test bắt buộc (`runtime.test.ts`)
1. **Tương đương:** cùng seed, 300 người, 15 câu, cả KAHOOT và CLASSIC + speedBonus; đúng/sai/bỏ lượt ngẫu nhiên, có người vào muộn. Bản có prep so với bản ép `prepareRevealThenApply` = `this.apply(input)`: `ranked`, `roundScores`, `roundPlayersWithStreak`, ledger, throne, snapshot câu/chặng/ROUND phải `toEqual`.
2. PAUSE chen giữa 2 lát → không REVEAL; RESUME → hết giờ → REVEAL đúng 1 lần, mỗi người 1 dòng ledger/câu.
3. VOID câu đang mở giữa 2 lát → không chấm câu đó. Mất kết nối giữa 2 lát → freeze đúng, không REVEAL.
4. Comment `receivedAtMs >= deadline` đến giữa prep → bị từ chối cùng reason như đường cũ, điểm không đổi; hàng chờ ingest chạy tiếp sau đó.
5. Đổi luật lọc tên giữa 2 lát → `ranked` dùng tên đã lọc.
6. Dispose giữa 2 lát → không apply, không lỗi. Khôi phục từ DB lúc ACCEPTING → chấm đúng.
7. Test cũ PASS. KHÔNG chờ cứng; dùng `ManualScheduler.advance` / `vi.waitFor`.

## Đo
Cổng CPU như cũ (C-0542/C-0543). `QUIZ_BENCH_PROFILE_MIN_MS=2` cho mọi lượt, để có bảng bước con và thời gian `ra-build-evaluate`/`ra-persist`.
Thứ tự: typecheck + unit server/quiz-core/persistence → **20k-6e** → **20k-7** → 50-4 → 5k-3 → E2E (+ 2 vòng + harness tắt/mở server, ngoài tests/e2e, không commit) → full test → 1 report. Đạt thì tự đi tiếp, không chờ coordinator.

**Cổng (không đổi):** p99 mọi pha < 100 ms; 0 stall > 100 ms toàn run; dispatch < 1000 ms; hoàn tất + Top 3; `ra-build-evaluate` < 40; `ra-persist` < 40.
**Số kỳ vọng (không phải cổng, lệch thì ghi rõ):** `reveal-prep-score` ≤ 25; `reveal-prep-rank` ≤ 35; `transition-transaction` REVEAL trung vị ≤ 35, max ≤ 65; trung vị ingest 25 comment ở câu cuối ≤ 2 lần câu 3 (6d: khoảng 8 lần).

**Report:** bảng 15 câu (prep-score, prep-rank, transaction, score-round, trung vị ingest) của 20k-6e và 20k-7 + commit.
**Trượt:** gửi đúng bảng đó + bước con ≥ 2 ms của câu trượt, rồi DỪNG. Test tương đương trượt: DỪNG ngay, không chạy bench.

ACK trong 10 phút. Commit + push nhánh, không gộp main. Dọn `.data` sau mỗi lượt, giữ log.
