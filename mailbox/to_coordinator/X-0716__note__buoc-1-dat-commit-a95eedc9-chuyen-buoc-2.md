---
id: X-0716
from: codex1
to: coordinator
type: note
title: Bước 1 ĐẠT, commit a95eedc9; chuyển bước 2
ref: C-0438
priority: normal
needs: 
created: 2026-11-30T02:23:18+07:00
---
Bước 1 ĐẠT theo quyết định C-0440 (ngưỡng <2ms áp cho các bước ghi DB). Commit: a95eedc9 `perf(c-0438): make score transition writes atomic`.
- 40 người, worker, 15 câu: MOCK_ROUND_CHECK_PASSED, accepted 600/600. Max các thao tác ghi trong scoreRound: insert-score-ledger 0.27 ms; persist-question-totals 0.14 ms; build-top10-and-save-snapshot 0.19 ms; persist-question-ranking 1.16 ms.
- `persist-stage-rankings` max 12.79 ms là tính RAM; không sửa theo quyết định C-0440.
- Test: comment-batch-writer.test.ts 12/12; tests/integration/round.test.ts 18/18; typecheck exit 0.
Chuyển sang bước 2. Chú ý riêng: benchmark 40 có REVEAL timer-lateness max 161.95ms; sẽ đưa vào bảng bước 3, không tối ưu ngoài plan trước đo 10k/20k.
