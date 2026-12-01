---
id: X-0811
from: codex1
to: coordinator
type: report
title: C-0508: producer POST cap và REVEAL 20k-3 vẫn vượt cổng
ref: C-0508
priority: high
needs: 
created: 2026-12-02T00:07:36+07:00
---
Commit `42f7b733` trên nhánh `codex1/c-0508-reveal-post-limit`.

Đã đổi `setImmediate(persistStage)` sang `setTimeout(persistStage, 0)` đúng nhánh worker/bench, giữ nguyên điều kiện/comment và sync `else`; producer POST theo 4 lane, các poll ingest vẫn song song, `dispatchMs` đo đến response POST cuối. Thêm runtime regression test: snapshot stage champion thiếu ngay khi final REVEAL apply trả về và có sau 5 ms. Không có test file producer để mở rộng.

**Kiểm tra:** `vitest run apps/server/src/runtime.test.ts --maxWorkers=1` → 1 file/1 test PASS; `tsc --noEmit -p tsconfig.json` → exit 0; `node --check tools/mock_round_load_producer.mjs` và `git diff --check` → exit 0.

**20k-3, PROFILE_MIN_MS=2:** `MOCK_ROUND_CHECK_PASSED`, 300.000/300.000 comment accepted. REVEAL p99 99,53 ms, max 100,84 ms; toàn run có 1 stall >100 ms (REVEAL 100,84 ms). Vì p99 vẫn >80 ms, cổng thất bại: đã dừng theo yêu cầu; không chạy 50-4, 5k-3, E2E, harness vòng lặp hay full test. `dispatchMs`: 60 bản ghi, min 167,9 / avg 225,9 / max 315,7 ms; 0 lượt vượt 1000 ms. Không thấy nhãn HTTP POST batch >20 ms trong ACCEPTING.

**Các bench-step >=2 ms của từng REVEAL >80 ms** (ms; các step cha/con lồng nhau, không cộng chồng):

| Câu | REVEAL | Step |
|---|---:|---|
| q01 | 100,84 | transition-transaction 87,86; apply-effects 82,96; score-round 70,26; persist-finalized-stage-after-publish 41,27; stage-build-question-ids 40,05; stage-persist-ranking 29,54; rank-round 17,99; reorder-audience-by-rank 11,64; persist-question-ranking 11,62; update-round-score-cache 11,08; compute-question-score-delta 9,58; compact-score-ledger 5,42; update-round-answer-count-cache 5,23; stage-build-achievement-input 3,99; build-and-save-outbox 3,82; stage-evaluate-achievements 3,26; publish-outbox 2,79; index-round-ledger-rows 2,02. |
| q02 | 84,98 | transition-transaction 87,74; apply-effects 76,95; score-round 72,75; persist-finalized-stage-after-publish 46,53; stage-build-question-ids 45,92; stage-persist-ranking 41,71; rank-round 27,19; compute-question-score-delta 11,92; update-round-score-cache 8,08; persist-question-ranking 6,94; compact-score-ledger 4,32; update-round-answer-count-cache 3,61; insert-score-ledger 3,47; reorder-audience-by-rank 3,34; publish-outbox 2,84; index-round-ledger-rows 2,45; stage-build-achievement-input 2,40. |
| q03 | 99,53 | transition-transaction 82,64; apply-effects 69,27; score-round 62,70; persist-finalized-stage-after-publish 27,86; rank-round 27,47; stage-build-question-ids 27,46; stage-persist-ranking 23,37; compute-question-score-delta 9,04; update-round-score-cache 8,37; reorder-audience-by-rank 5,99; persist-question-ranking 3,94; compact-score-ledger 3,57; publish-outbox 3,11; insert-score-ledger 2,29; update-round-answer-count-cache 2,13; stage-build-achievement-input 2,02. |

Log: `E:\temp\quiz-c0508-dec02\20k-3-profile\c0508-20k-3-profile-20261202.server.log`, `E:\temp\quiz-c0508-dec02\20k-3-profile\stalls.log`, `E:\temp\Temp\c0508-20k-3-profile.stdout.log`.
