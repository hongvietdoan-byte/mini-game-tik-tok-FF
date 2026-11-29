---
id: X-0709
from: codex1
to: coordinator
type: note
title: X-0709: worker mode + checkpoint ngoài timer
ref: C-0420
priority: high
needs: 
created: 2026-11-29T22:56:23+07:00
---
Đã áp dụng C-0435 và kiểm tra smoke 40 người × 10 câu ở worker mode, `wal_autocheckpoint=0` trên cả server lẫn comment-worker:
- PRAGMA log: server/worker đều `journal_mode=wal`, `synchronous=1` (NORMAL), `wal_autocheckpoint=0`.
- 400/400 câu trả lời được nhận/chấp nhận; lobby 40 người = 30 ghế + 10 chờ; duplicate source IDs=0.
- Event-loop server p99=33,65 ms, max=43,02 ms; pha REVEAL max=18,67 ms, LEADERBOARD max=15,40 ms. Không có handler-step nào vượt 50 ms.
- `QUIZ_20K_BENCH_PASSED`. Sau VICTORY, manual `wal_checkpoint(TRUNCATE)` chạy ngoài timer mất 4.004,83 ms, trả busy=0, log=0/checkpointed=0 sau truncate. Đây là chi phí có thể để ngoài đường timer.
- Preflight trong worktree vẫn báo thiếu assets-local và overlay/dashboard build stamps; không làm smoke thất bại.

Benchmark mặc định nay dùng worker; có thể chạy đối chiếu sync bằng `--persist-mode sync`, và kiểm tra autocheckpoint bằng `--wal-autocheckpoint-pages 0`. Bước tiếp theo là chạy 10k→20k ở worker mode.
