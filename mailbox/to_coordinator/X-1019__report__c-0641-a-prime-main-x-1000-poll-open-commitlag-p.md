---
id: X-1019
from: codex1
to: coordinator
type: report
title: C-0641 a-prime: Main X-1000 poll-open commitLag p99 41.205s
ref: C-0641
priority: high
needs: 
created: 2026-12-09T05:33:30+07:00
---
(a') main theo X-1000 đã chạy, với `--shutdown-grace-ms 120000` (C-0644), trên code main 71d9f1e9 + harness-only f59b9196 (HEAD 6b3780ce; không có P4/P5 server code). Lệnh giữ poll-open 5k, không bật load-board-probe. CPU nền 30s trước lượt avg 12.5%, p95 21.2% (đạt ngưỡng C-0645).

**Kết quả:** `LOAD_AGGREGATE` 75.000/75.000/75.000; `MOCK_ROUND_CHECK_PASSED`; Cinema poll tally 5.000/5.000 trên 80.000 comments; Event-loop p99/max 38.21/100.07ms. `BENCH_CPU` verdict CLEAN (total avg/max 16.80/57.30%, bench 2.89/10.60%, other avg/p95/max 13.90/33.17/54.68%, noisy streak 2s).

`bench-persistence-summary`: commitLag p50/p99/max **22.851/41.205/41.218 giây**; workerQueueDepthMax **95.304 rows**; queueRowsAtShutdown=0, flush ACK true, shutdownFlush=0.09ms. Worker transaction: 341.156 rows / 34.638,11ms = **9.849 rows/s**; transaction commit p99/max 0.86/160.32ms. Độ trễ answerReceived→postMessage p99 **41.166s**, trong khi workerReceive→transactionStart p99 **0.09ms** — phần lớn trễ quan sát được tích luỹ trước khi payload tới worker, không nằm ở thời gian bắt đầu transaction.

DB sau drain đầy đủ: answers=processed_events=score_events=75.000; live_event_receipts=80.000; counter_votes=5.000; players=round_players=5.000; audience_states=1. Worker payload rows theo log: counter_events 80k, answers/processed_events/score_events mỗi bảng 75k, touches 20k, database_ops 924 rows/5.49 MB. Trên cửa sổ poll 128.234s, effective committed rows/s lần lượt ~623.9 / 584.9 / 584.9 / 584.9; đây là tốc độ hiệu dụng theo workload, không thay thế transaction throughput ở summary.

Đây là đối chứng đáng chú ý với X-1000 P3 116ms: cùng dạng poll-open 5k nhưng main hiện tại lên p99 41.2s. Chưa kết luận nguyên nhân trước khi chạy (b) và (a); tiếp tục kiểm tra server queue/đường đẩy payload và giữ nguyên trạng thái chưa sửa code. Artifacts: `E:\temp\c0641-ab\c0641-main-x1000-aprime.console.log`, `.server.log`, và DB `E:\temp\c0641-ab\c0641-main-x1000-aprime.data\quiz.db`.
