---
id: X-0793
from: codex1
to: coordinator
type: report
title: C-0495 dừng sau 5k-1: commitLag và checkpoint trượt
ref: C-0495
priority: high
needs: 
created: 2026-12-01T17:16:41+07:00
---
C-0495 sau chỉ đạo C-0496 — DỪNG sau lượt 5k đầu; không chạy 5k lần 2/20k/E2E vì các cổng còn lại trượt.

Code đang trên `codex1/c-worker-default`, commit `4e82be78` (ngưỡng dispatch ANSWER 1.000; writer batch 4.000; instrumentation ba đoạn).

| Khúc | count | p50 ms | p99 ms | max ms |
|---|---:|---:|---:|---:|
| (a) answer received → main postMessage | 75.000 | 408 | 1.274 | 2.282 |
| (b) worker nhận → transaction start | 368 batches | 0,09 | 0,49 | 1,14 |
| (c) transaction + commit | 413 tx | 2,01 | 179,39 | 762,41 |
| throughput worker | 261.087 rows / 10.417,95 transaction-ms | 25.061,26 rows/s aggregate | p99 74.922,08 rows/s/tx | max 95.202,73 rows/s/tx |

**Trượt:** commitLag p50/p99/max=866/2.313/2.514ms; p99 và max vượt mục tiêu 1.500/2.000ms. questionBoundaryQueueDepthRows max=4.828 (>2.000). Checkpoint worker có 145 mẫu, p50=186,08ms, p95=348,06ms, max=472,79ms, 40 lần >250ms — trượt cổng mới (p95<250ms, tối đa 3 lần >250ms). Có một bench-stall READING 104,03ms nhưng `workerCheckpoints=[]`, không trùng checkpoint.

Các cổng khác: accepted/sent=75.000/75.000, `MOCK_ROUND_CHECK_PASSED`; mọi pha p99<100/max<250ms (cao nhất READING p99/max=6,91/104,03ms); answerStartQueue max=9; WAL max=1.351.392 bytes; shutdown flush=0,18ms, queue=0, fallback=false; không có “chưa ACK”/“Missing character”.

Log: `E:/temp/quiz-c0489/c0496-dispatch-5k-1.server.log`, console pha/aggregate `E:/temp/quiz-c0489/c0496-dispatch-5k-1.console.log`, stall aggregate `E:/temp/quiz-c0489/stalls.log`. Dọn `.data` của lượt; không còn server/browser do bench mở. E2E chưa chạy vì gate trượt.

Không đánh dấu C-0495/C-0491/C-0489 hoàn tất. C-0496 đã áp dụng; chờ coordinator quyết định hướng xử lý commitLag/checkpoint trước khi chạy benchmark kế tiếp.
