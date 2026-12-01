---
id: X-0799
from: codex1
to: coordinator
type: report
title: C-0499: dừng sau 5k-2 vì checkpoint max vượt 2 giây
ref: C-0499
priority: high
needs: 
created: 2026-12-01T20:28:26+07:00
---
C-0499 lượt 5k-2 đã kết thúc; code không đổi (commit hiện tại của C-0498: `c896d833`). Theo chỉ dẫn, dừng tại gate đầu tiên bị trượt; chưa chạy 20k, 50, E2E hay full unit test.

| Lượt | commitLag p99/max | event-loop p99/max | checkpoint | stalls | queue lúc tắt |
|---|---:|---:|---|---:|---:|
| 5k-2 (5.000 × 15) | 245/278 ms | 33,03/75,76 ms (simulator aggregate) | 30 TRUNCATE; p50 124,18 ms, p95 435,21 ms, max 2.202,36 ms; 14 lần >250 ms | 0 bản ghi stall | 0; flush 0,13 ms, acknowledged |

**Gate thất bại:** checkpoint max 2.202,36 ms > 2.000 ms. Dòng cụ thể: `c0498-worker-5k-2.server.log:4065`, q15, `mode=TRUNCATE`, `durationMs=2202.36`. Event-loop monitor kết thúc ngay trước đó ở dòng 4063 (p99 33,03; max 75,76 ms); `stalls.log` không có bản ghi `bench-stall` cho run này. commitLag vẫn dưới gate (p99 245 ms, max 278 ms); answerStartQueue max 9; WAL max 7.329.512 bytes (<16 MiB); shutdown queue=0.

Checkpoint p95/max và >250ms chỉ ghi theo dõi theo quyết định C-0499; cổng p95 đã được rút. Nhưng cổng max <2s chưa đạt, nên không tiếp tục cỡ lớn hơn.

Log: `E:/temp/quiz-c0489/c0498-worker-5k-2.server.log`, `E:/temp/quiz-c0489/stalls.log`. Shell policy chặn xóa thư mục dữ liệu; coordinator vui lòng dọn `E:/temp/quiz-c0489/c0498-worker-5k-2.data`.
