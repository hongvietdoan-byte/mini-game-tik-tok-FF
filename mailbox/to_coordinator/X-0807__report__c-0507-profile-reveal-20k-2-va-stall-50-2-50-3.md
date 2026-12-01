---
id: X-0807
from: codex1
to: coordinator
type: report
title: C-0507: profile REVEAL 20k-2 và stall 50-2/50-3
ref: C-0507
priority: high
needs: 
created: 2026-12-01T22:52:18+07:00
---
Commit `c896d833`, cùng harness `tools/run_mock_round_bench.mjs` (`--questions 15`, worker), profiler `QUIZ_BENCH_PROFILE_MIN_MS=2`; chạy tuần tự 20k-2 → 50-2 → 50-3. Cả ba `MOCK_ROUND_CHECK_PASSED`.

**Kết quả cổng:** 20k-2 REVEAL lateness p99 85,28 ms / max 89,99 ms (113 mẫu); 4 lần >80 ms: q01, q04, q05, q08. Nhưng toàn run có 1 stall >100 ms: q15, ACCEPTING 100,11 ms, không phải cold-start; GC 22,78 ms. Stall window được profiler phủ 72,47 ms: HTTP POST batch 62,76 ms + `processPendingCommentIngest` 9,71 ms. Vì vậy p99 REVEAL đạt, nhưng tiêu chí 0 stall chưa đạt. 50-2: REVEAL p99/max 17,45/18,29 ms, 0 stall. 50-3: 14,34/14,84 ms, 0 stall. Hai lượt 50 không có stall >100 ms để liệt kê, không có stall q01/cold-start.

**20k-2 — các bench-step của từng REVEAL >80 ms, giảm dần (ms):**
- q01 (89,99): transition-transaction 65,29; apply-effects 60,30; score-round 49,66; persist-finalized-stage-after-publish 35,21; stage-build-question-ids 34,48; stage-persist-ranking 27,28; rank-round 12,75; reorder-audience-by-rank 9,71; update-round-score-cache 8,06; compute-question-score-delta 6,58; persist-question-ranking 6,44; update-round-answer-count-cache 5,06; compact-score-ledger 4,29; build-and-save-outbox 3,83; stage-build-achievement-input 2,85; publish-outbox 2,58; stage-evaluate-achievements 2,53. Tổng scoreRound con 43,18 vs score-round 49,66; score-round + reorder 59,37 vs apply-effects 60,30; apply-effects + build/save 64,13 vs transaction 65,29.
- q04 (80,57): transition-transaction 41,00; apply-effects 39,25; score-round 37,30; persist-finalized-stage-after-publish 24,46; stage-build-question-ids 24,13; stage-persist-ranking 22,21; rank-round 9,62; update-round-score-cache 6,94; compute-question-score-delta 4,45; compact-score-ledger 4,09; publish-outbox 3,48; update-round-answer-count-cache 2,88; persist-question-ranking 2,15; insert-score-ledger 2,09; publish-emit 2,09. Tổng con scoreRound 32,22 vs 37,30; apply children 37,30 vs 39,25; transaction children 39,25 vs 41,00.
- q05 (80,42): transition-transaction 51,44; apply-effects 48,79; score-round 41,05; persist-finalized-stage-after-publish 29,28; stage-build-question-ids 28,98; stage-persist-ranking 26,23; rank-round 11,97; reorder-audience-by-rank 7,10; update-round-score-cache 6,39; compact-score-ledger 5,46; persist-question-ranking 3,40; update-round-answer-count-cache 3,25; compute-question-score-delta 2,58; publish-outbox 2,49; insert-score-ledger 2,19; build-and-save-outbox 2,02. Tổng con scoreRound 35,24 vs 41,05; apply children 48,15 vs 48,79; transaction children 50,81 vs 51,44.
- q08 (85,28): transition-transaction 47,21; apply-effects 38,28; score-round 36,53; persist-finalized-stage-after-publish 23,84; stage-build-question-ids 23,54; stage-persist-ranking 21,85; rank-round 13,47; update-round-score-cache 6,42; compact-score-ledger 3,88; compute-question-score-delta 3,52; publish-outbox 2,51; update-round-answer-count-cache 2,43. Tổng con scoreRound 29,72 vs 36,53; apply children 36,53 vs 38,28; transaction children 38,28 vs 47,21.

Danh sách step gồm các bản ghi >=2 ms (ngưỡng profiler); tổng chỉ cộng các con trực tiếp để tránh cộng chồng parent/child. Log không gắn question ID vào step; q được ghép theo thứ tự 15 REVEAL transition. Log stall q15: `c0507-worker-20k-2.server.log:19526-19528`. Logs giữ tại `E:/temp/quiz-c0489/c0507-worker-{20k-2,50-2,50-3}.{server,runner}.log`; ba thư mục `.data` tương ứng đã xóa. Không sửa code, không chạy E2E/full test.
