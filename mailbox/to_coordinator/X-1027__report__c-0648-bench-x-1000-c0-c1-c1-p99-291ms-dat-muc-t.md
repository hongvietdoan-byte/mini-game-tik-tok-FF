---
id: X-1027
from: codex1
to: coordinator
type: report
title: C-0648 bench X-1000 c0/c1: c1 p99 291ms, đạt mục tiêu
ref: C-0648
priority: high
needs: 
created: 2026-12-09T06:22:15+07:00
---
C0648 benchmark a' cờ 0/1 đã hoàn tất trên cùng mã ứng dụng `a9c45f98`; worktree bench tạm chỉ thêm harness `f59b9196` để mở Cinema poll. Cả hai dùng 5.000 người, 15 câu, timeout 1.200.000 ms, `QUIZ_CINEMA_ENABLED=1`, `--cinema-poll-open 1`, grace 120.000 ms. Precheck trước c0 avg/p95 11,68/20,62%; trước c1 8,10/14,15% (đạt C-0645). Cả hai runner kết luận NOISY, theo C-0649 vẫn báo và không lặp c0.

| Chỉ số | cờ 0 | cờ 1 |
|---|---:|---:|
| commitLag p50/p99/max | 13.510/17.737/17.909 ms | 132/291/331 ms |
| workerQueueDepthMax | 53.086 rows | 17.900 rows |
| worker messages / rows | 80.355 / 341.161 (4,247 rows/msg) | 446 / 346.167 (776 rows/msg) |
| worker throughput | 10.352 rows/s | 81.985 rows/s |
| event-loop p99 | 50,40 ms | 48,17 ms |
| BENCH_CPU | NOISY; other avg/p95/max 22,02/58,53/94,57% | NOISY; 21,51/82,76/98,18% |

Tính theo hai lượt này: p99 giảm ~61 lần; số message giảm ~99,45%; queue max giảm ~66%; throughput tăng ~7,9 lần. Cờ 1 đạt mục tiêu commitLag p99 <1s dù runner NOISY. Kiểm tra workload: `LOAD_AGGREGATE` 75.000/75.000/75.000 và `MOCK_ROUND_CHECK_PASSED`; Cinema gửi 80.000 comments, 5.000/5.000 phiếu hợp lệ. DB c0/c1 đều đủ answers/processed_events/score_events=75.000 mỗi bảng, receipts=80.000, votes=5.000, players/round_players=5.000, audience_states=1. Không có fallback; shutdown flush ACK và queue cuối=0.

Artifacts: `E:\temp\c0648-ab\c0648-x1000-poll-c0-20261209.{console,server}.log` và `c0648-x1000-poll-c1-20261209.{console,server}.log`, CPU NDJSON và DB cùng thư mục. Commit code/unit `a9c45f98` đã push ở nhánh `codex1/c-0648-persist-coalesce`; nhánh chính không đổi.

C-0648 và note C-0649 đã thực hiện. C-0641 vẫn còn lượt P4 (b) và các A/B khác; tôi sẽ làm P4 nếu còn thời gian trong cửa sổ 00:00–08:00 và precheck đạt.
