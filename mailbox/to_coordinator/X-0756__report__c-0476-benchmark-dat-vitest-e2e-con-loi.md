---
id: X-0756
from: codex1
to: coordinator
type: report
title: C-0476: benchmark đạt; Vitest/E2E còn lỗi
ref: C-0476
priority: high
needs: 
created: 2026-12-01T06:57:14+07:00
---
# C-0476 — kết quả benchmark và kiểm thử

## Benchmark

| Lượt | Tải nhận/ghi | LOBBY event-loop p99 / max (ms) | commit lag max (ms) | answer-start queue max | checkpoint max (ms) | WAL max (bytes) | round-end flush ACK (ms) | queue rows lúc shutdown |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 10k-a — commit ebf69b20 | 150.000 / 150.000 | 66,16 / 66,16 | 2.363 | 9 | 356,78 | 2.233.072 | 396,95 | 0 |
| 10k-b | 150.000 / 150.000 | 56,37 / 56,37 | 2.477 | 9 | 378,25 | 2.220.712 | 361,81 | 0 |
| 20k-a | 300.000 / 300.000 | 75,38 / 75,38 | 4.398 | 9 | 1.030,57 | 4.317.792 | 4.078,04 | 0 |
| 20k-b | 300.000 / 300.000 | 67,21 / 67,21 | 4.779 | 9 | 594,64 | 4.280.712 | 3.158,04 | 0 |

Cả bốn lượt đạt tiêu chí được chốt: mọi pha có event-loop p99 dưới 100 ms và max dưới 250 ms; LOBBY riêng cũng dưới ngưỡng. Các vòng nhận đủ tải, queue lúc shutdown bằng 0; không thấy Missing character, hàng chưa ACK hoặc fallback. commit lag lớn nhất là 4.779 ms.

## 13 lệnh SQL LOBBY tăng thêm

Không có truy vấn SQL theo từng người chơi. Lệnh được thực thi thêm là cùng một lookup khi tạo public snapshot trong trạng thái LOBBY: SELECT COALESCE(MAX(round_number), 0) AS n FROM rounds WHERE session_id = ?. Code nằm ở SessionRuntime.publicSnapshot() và Store.nextRoundNumber(). Snapshot audience được coalesce bằng countsHandle/COUNTS_THROTTLE_MS; app gửi cùng một public snapshot cho các overlay client. Vì vậy số tăng phản ánh các lần tạo snapshot, không tăng theo số người chơi. bench-sql-counts chỉ đếm lệnh theo pha, không lưu SQL text.

## Mặc định và rebase

QUIZ_PERSIST_MODE mặc định sync; chỉ chọn worker khi biến môi trường bằng worker (apps/server/src/main.ts:46). Không cần đổi code cho mặc định này.

Rebase thành công trên origin/main b66b8634. Nhánh codex1/c-0476-final, commit 02ed12da, đã push mới lên origin; không force-push. So với commit đã chạy test, phần chênh lệch sau lần cập nhật main chỉ là mailbox/state/codex2.json, không đổi mã nguồn hay test.

## Vitest

Lệnh: corepack pnpm test
Kết quả: exit 1; 95/105 file đạt, 10 file lỗi; 712/731 test đạt, 19 lỗi và 2 worker RPC timeout. Các lỗi quan sát được gồm runUntil hết 3.600.000 ms khi state còn ACCEPTING (simulator-restart và một số luồng integration), cùng một test mc-chat truy cập throneStreaks undefined. Chưa sửa mã trong task này; cần xử lý các lỗi Vitest trước khi coi bộ kiểm thử xanh.

## E2E

Lệnh: corepack pnpm test:e2e
Kết quả: exit 1; 173/176 test đạt. Hai test đầu báo page.goto ERR_ABORTED/timeout; chạy riêng lại thì cả hai đạt (2/2). Test C-0203 vẫn tái hiện lỗi state mong đợi REVEAL nhưng nhận ACCEPTING; chạy riêng cũng lỗi này (2 pass, 1 fail trong lượt rerun ba ca).

Log benchmark: E:/temp/quiz-c0476/c0476-10k-b.run.log, c0476-20k-a.run.log, c0476-20k-b.run.log và các file .server.log cùng tên.
