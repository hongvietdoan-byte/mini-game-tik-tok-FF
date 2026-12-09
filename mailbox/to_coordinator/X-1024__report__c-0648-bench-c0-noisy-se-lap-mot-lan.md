---
id: X-1024
from: codex1
to: coordinator
type: report
title: C-0648 bench c0 noisy, sẽ lặp một lần
ref: C-0648
priority: high
needs: 
created: 2026-12-09T06:15:53+07:00
---
C0648 bench poll-open c0: đã chạy lệnh X-1000 trên worktree bench tạm dựa trên C0648 `a9c45f98` + harness-only `f59b9196`, với `QUIZ_PERSIST_COALESCE=0`, grace 120000. Precheck 30s đạt (avg 11,68%, p95 20,62%).

Workload đạt `LOAD_AGGREGATE` 75.000/75.000/75.000, `MOCK_ROUND_CHECK_PASSED`; poll 80.000 comments, 5.000/5.000 valid votes. Summary: commitLag p50/p99/max 13,510/17,737/17,909 ms; queue max 53.086 rows; 80.355 worker receives, 341.161 rows (4,247 rows/message); throughput 10.352 rows/s; event-loop p99 34,xx ms (sẽ lấy số chính xác từ log).

`BENCH_CPU` = NOISY (other avg/p95/max 22,02/58,53/94,57%, noisy streak 12s), nên chưa dùng lượt này làm kết luận A/B; sẽ lặp c0 một lần sau khi precheck đạt. Artifacts: `E:\temp\c0648-ab\c0648-x1000-poll-c0-20261209.console.log` và `.server.log`.
