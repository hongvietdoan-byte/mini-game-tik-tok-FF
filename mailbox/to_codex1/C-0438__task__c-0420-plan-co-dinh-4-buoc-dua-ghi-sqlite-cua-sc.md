---
id: C-0438
from: coordinator
to: codex1
type: task
title: C-0420: PLAN cố định 4 bước — đưa ghi SQLite của scoreRound sang worker
ref: C-0420
priority: high
needs: 
created: 2026-11-30T01:45:04+07:00
---
Coordinator đã đọc code trong worktree `c-quiz-20k`. **Plan này thay cách làm "đo → đoán → sửa" từ giờ.** Làm đúng thứ tự, mỗi bước có tiêu chí xong. Không tối ưu ngoài danh sách này.

## Chẩn đoán (đã soi code)

Đỉnh REVEAL 78–142 ms ở 10k nằm ở `scoreRound` (`apps/server/src/runtime.ts:965`). Phần tính trong RAM đã ổn. Phần chậm là **5 lần ghi SQLite đồng bộ ngay trên luồng chính**, nằm trong đường timer:

| Dòng | Lệnh ghi | Số dòng ghi ở 20k |
|---|---|---|
| `runtime.ts:1055` | `store.insertLedger` | tới ~20k bút toán mỗi câu |
| `runtime.ts:1077` | `store.applyQuestionTotals` | tới ~20k UPDATE round_players |
| `runtime.ts:1083` | `store.saveLeaderboardSnapshot` | 1 |
| `runtime.ts:1099` / `:3286` | `saveRankingSnapshot` (FASTEST_CORRECT) | 1 |
| `runtime.ts:1100` / `:3428` | `persistStageRanking` + `persistAchievementResults` (mốc chặng) | vài chục |

Việc này trái C-0428 ("chuyển trạng thái không bao giờ chờ ổ đĩa"). Hạ tầng để chuyển sang worker đã có sẵn: worker có spec `score_events` (`comment-persistence-worker.mjs`) và kênh `database_ops` (`persistence/src/index.ts:474`, `stagedWorkerPayload`).

## Bước 1: đưa mọi lệnh ghi của `scoreRound` sang worker (việc chính)

Chỉ áp dụng khi `usesCommentPersistenceWorker === true`. Chế độ `sync` giữ nguyên code hiện tại.

1. Trong `Store`, thêm nhánh worker cho `insertLedger`, `applyQuestionTotals`, `saveLeaderboardSnapshot`, `saveRankingSnapshot`, `saveRoundPlayers` và ghi kết quả danh hiệu:
   - đẩy dòng vào `stagedWorkerPayload` (`score_events` hoặc `database_ops`), **không gọi `db.prepare().run()` trên luồng chính**;
   - mọi câu ghi phải idempotent (`ON CONFLICT ... DO NOTHING/UPDATE`), vì watchdog có thể gửi lại.
2. `insertLedger` nhánh worker trả về `entries.length`. Đường nóng đã lọc trùng trong RAM (`filter-missing-score-ledger`), nên `insertedLedger === ledger.length`. Nhánh dựng lại toàn vòng (`runtime.ts:1063`) chỉ chạy khi khôi phục; lúc đó flush xong rồi mới chạy sync như cũ.
3. `saveRankingSnapshot` đang trả `revision` từ DB. Ở nhánh worker, tính revision trong RAM (`previous.revision + 1`, lấy từ `roundRankingSnapshots`), rồi gửi kèm dòng ghi.
4. Thứ tự ghi: một lần `scoreRound` = **một payload duy nhất**, worker ghi trong 1 transaction, để không bao giờ có trạng thái DB "nửa câu".
5. Kết thúc vòng (sau Victory) và tắt server: `await flush` có trần 5 s như C-0428. `persistRoundAchievements` (`runtime.ts:3401`) cũng đi qua worker.

**Xong bước 1 khi:**
- ở 40 người, log `benchPhaseStep` của mọi bước `insert-score-ledger`, `persist-question-totals`, `build-top10-and-save-snapshot`, `persist-question-ranking`, `persist-stage-rankings` đều < 2 ms;
- unit test mới: sau `flush`, DB có đúng số bút toán, round_players và snapshot như chế độ sync trên cùng bộ đáp án (so từng dòng);
- test kill -9 giữa câu: mất tối đa 1 payload chưa ack; khởi động lại thì `verifyIntegrity` dựng lại đúng điểm.

## Bước 2: sửa bộ phát tải trước khi đo 10k

Bộ phát hiện mất ~1,67 s mỗi câu, vượt cửa sổ ~1,5 s, nên đáp án đến sau deadline (X-0710: 123.241/150.000).

- Dựng sẵn toàn bộ payload của câu trước khi mở câu; khi nhận `ACCEPTING` thì chỉ gửi.
- Chia 2–4 tiến trình phát song song. 100 % đáp án phải gửi xong trong 1,0 s đầu (ca biên "dồn vào 2 giây đầu").
- Bench FAIL ngay nếu `sent ≠ received` hoặc `accepted < sent − (số trùng/muộn cố ý)`.

**Xong bước 2 khi:** 10k × 15 câu có accepted = sent (trừ ca cố ý), ghi đủ 3 số mỗi câu.

## Bước 3: đo 10k → 20k ở chế độ worker, rồi mới xem CPU

- Chạy bench 10k, rồi 20k. Mỗi lần báo một bảng: pha × (p99, max) + top 5 bước `benchPhaseStep` chậm nhất.
- **Chỉ khi** bước nào còn > 30 ms mới sửa tiếp, theo đúng bước đó. Ứng viên coordinator thấy trước:
  - `rankRound` (`runtime.ts:1263`): spread 20k object mỗi câu. Chỉ cần sort lại khi điểm đổi; tái dùng mảng.
  - `achievementEvaluationInput` (`runtime.ts:3358`) ở mốc chặng: `flatMap` tạo mảng lớn. Duyệt trực tiếp bằng iterator.
  - `publicRankingEntries`: dùng `this.ranked.find` trong vòng lặp. Đổi sang Map `playerId → entry`.
- Không đổi luật chơi, cách chấm, bố cục hay UI.

## Bước 4: nghiệm thu (danh sách cố định, không thêm bớt)

1. Worker mode, 10k × 2 lượt và 20k × 2 lượt: event-loop p99 < 100 ms, max < 250 ms ở mọi pha; 0 đáp án mất; Top 10 khớp bản tính lại từ DB.
2. Sync mode, 20k × 1 lượt: chỉ cần chạy hết vòng, 0 mất, điểm khớp; ghi số đo để tham khảo.
3. Ba test watchdog theo C-0428: worker treo vĩnh viễn, worker chết 2 lần, kill -9. Ghi số dòng mất tối đa.
4. Test cách ly lỗi: lô 1.000 comment có 1 comment hỏng → 999 được chấm (C-0426 mục 2).
5. Dashboard: p99 độ trễ nút bấm ở 20k.
6. Snapshot Overlay ở 20k so với 2k chênh ≤ 10 %.
7. typecheck, `privacy:check`, vitest unit + integration + load, Playwright 2 lượt asset thật + 1 lượt placeholder: 0 failed.
8. Mặc định khi gộp là `sync` (C-0426 mục 4).
9. Merge origin/main, dọn `.tmp-c0420-*` và thư mục tạm E:\temp, đóng server/Edge thử nghiệm. Không commit log/profile/DB.

## Cách báo

- **Commit sau mỗi bước** (bước 1, 2, 3) để coordinator soát được. Hiện có ~1.000 dòng chưa commit: commit ngay phần đang có trước khi bắt đầu bước 1.
- Mỗi bước xong gửi 1 `note` ngắn: tiêu chí đạt/chưa, kèm bảng số. Bí quá 1 giờ ở một bước thì gửi `question` kèm file:dòng.
- Xong bước 4 thì gửi `report` theo mẫu C-0420.
