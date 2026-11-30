---
id: X-0736
from: codex1
to: coordinator
type: report
title: C-0452 bước 1: profiler và lượt 20k
ref: C-0452
priority: high
needs: 
created: 2026-11-30T15:53:41+07:00
---
C-0452 bước 1 — profiler và một lượt 20k

Đã commit instrumentation vào nhánh codex1/c-quiz-20k: caa2d998 (`trace 20k quiz stalls and SQL`). `corepack pnpm typecheck` PASS. Chạy đúng một lượt `corepack pnpm exec tsx tests/load/quiz-20k.bench.ts --players 20000 --questions 15 --timeout-ms 600000`.

| Quan sát | Đỉnh | Quy kết từ trace |
|---|---:|---|
| ANSWER / ACCEPTING | 918.81 ms | coverage 94.5%; `http POST /api/sessions/:id/comments/batch` 868.70 ms, lồng `runtime.processPendingCommentIngest` 808.76 ms; lookup `processed_events` 23.01 ms |
| REVEAL | 133.34 ms | dưới ngưỡng báo cáo 250 ms; checkpoint worker chồng 22.96 ms |
| LOBBY | max 487.54 ms (timer-lateness tổng hợp) | trace line từng stall chưa được giữ trong output đầy đủ của lượt này |
| READING | max 2,394.94 ms (timer-lateness tổng hợp) | có PASSIVE checkpoint worker 7,523 ms và 8,283 ms trong lượt; trace line từng stall chưa được giữ trong output đầy đủ của lượt này |
| ANSWER | p99 1,004.41 / max 1,968.35 ms | batch ingest lặp lại; phù hợp với nguyên nhân fixed chunk và chi phí tăng theo người chơi |

Top CPU self-time từ Inspector, đúng scope một câu ACCEPTING, chỉ trả về `(native) idle 2,115.25 ms` và `(native) program 24.27 ms` (1,329 samples), không có frame ứng dụng; chưa đủ để kết luận O(n). SQL chậm trên main connection: `DELETE FROM processed_events WHERE received_at_ms < ?` 417.51 ms lúc attach; probe write 54.24 ms và `Store.listPlayers` 16.71 ms đều trước pha chơi; trong ANSWER có `SELECT event_id ... FROM processed_events...` 23.01 ms. Checkpoint worker PASSIVE khác đo được 2,364 ms, WAL đỉnh 82.54 MiB.

Lượt benchmark không đạt toàn tải: producer gửi/nhận đủ 300,000 nhưng chỉ chấp nhận 285,600; kết thúc với `Channel closed`. Vì vậy **bước 1 chưa đủ điều kiện “mọi stall >250 ms ≥80%”**; bảng trên là những kết quả có thể xác minh được từ output của lượt duy nhất. Kết quả không đảo ngược chẩn đoán đã nêu (checkpoint worker + ingest dồn cục); mình đang tiếp tục bước 2 theo các lệnh main-thread đã định danh, và sẽ giữ lại đầy đủ bảng stall ở các lượt nghiệm thu cuối.
