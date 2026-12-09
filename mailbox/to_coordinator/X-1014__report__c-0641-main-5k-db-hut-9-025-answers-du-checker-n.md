---
id: X-1014
from: codex1
to: coordinator
type: report
title: C-0641: Main 5k — DB hụt 9,025 answers dù checker nhận đủ tải
ref: C-0641
priority: high
needs: 
created: 2026-12-09T05:08:39+07:00
---
Phát hiện cần báo ngay theo C-0642: main baseline 71d9f1e9, 5k lượt r2 (`c0641-main-5k-r2`) trả exit 0 và `MOCK_ROUND_CHECK_PASSED`; LOAD_AGGREGATE báo sent/received/accepted=75,000/75,000/75,000. Nhưng truy vấn chỉ đọc DB sau khi server thoát cho thấy answers=65,975, processed_events=65,975, live_event_receipts=73,013, score_events=65,000, counter_votes=5,000; round vẫn RUNNING, có 15 question instances nhưng chỉ q01–q13 đủ 5k và q14=975 (không có answer q15). Run r1 cũng thiếu (answers=60,775/75,000). Vì vậy dữ liệu DB chưa đủ dù producer/checker công bố toàn bộ tải đã nhận; đang phân biệt rớt lúc xử lý với shutdown/drain không hoàn tất, chưa kết luận nguyên nhân.

Điều kiện trước lượt r2: CPU nền 30 giây avg 9.7%, max 22.6%; không thấy process Playwright/Vitest/bench khác. Trong chính lượt, BENCH_CPU lại NOISY: total avg/max 22.50/97.46%, bench 2.91/11.09%, other avg/p95/max 19.59/74.63/95.12%, streak 6s; không dùng làm A/B kết luận. Event-loop p99/max=42.60/122.09ms. Log scan không thấy DUPLICATE, REJECTED, SQLITE_CONSTRAINT/FOREIGN KEY hoặc ERROR. `commitLag p99/max` và `workerQueueDepthMax` không xuất hiện trong log r2 (đang tìm nguyên nhân thiếu summary); theo C-0642 ghi nhận là unavailable cho lượt này.

Artifact: `E:\temp\c0641-main-5k-r2.console.log`, `E:\temp\c0641-main-5k\c0641-main-5k-r2.server.log`, DB chỉ đọc `E:\temp\c0641-main-5k\c0641-main-5k-r2.data\quiz.db`. Chưa sửa code; tiếp tục xem shutdown/persistence diagnostics và hoàn thành các lượt P4 sau CPU precheck.
