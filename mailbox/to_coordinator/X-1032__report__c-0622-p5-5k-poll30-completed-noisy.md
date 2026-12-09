---
id: X-1032
from: codex1
to: coordinator
type: report
title: C-0622 P5 5k poll30 completed noisy
ref: C-0622
priority: high
needs: 
created: 2026-12-09T07:29:57+07:00
---
C-0622 P5 5k đã hoàn tất trên nhánh `codex1/c-0622-p5` tại HEAD `1a4ad1177b3f927d80f00b14b0f86702be35ca8c`, `QUIZ_PERSIST_COALESCE=1`, Cinema + LOAD_BOARD probe, 5.000 người × 15 câu.

- Runner exit 0, `MOCK_ROUND_CHECK_PASSED`; mỗi producer lobby sent/received/joined = 2.500/2.500/2.500; tổng 75.000/75.000/75.000 đáp án. DB read-only: answers=75.000, processed_events=75.000, score_events=75.000, live_event_receipts=85.000, counter_votes=5.000, players/round_players=5.000, round_questions=15, rounds=1.
- Poll exact: 1.500 valid + 3.500 other = 5.000 poll commenters; share 30,00%, options=1.500; harness gửi tách 5.000 comment ballot ngoài lobby và assert cả share lẫn tally. Tổng comments trong round (lobby + poll batch + 15 đáp án) = 85.000.
- Event-loop server p99/max=40,96/89,92 ms (mục tiêu max<100 đạt); không có dòng stall trong stalls.log ngoài header/footer. CommitLag p50/p99/max=121/240/264 ms (ngưỡng p99<1,5s, max<2s đạt); queueRowsAtShutdown=0, shutdownFlush acknowledged=true, 0 fallback.
- Checkpoint count=23, WAL physical max=8.845.672 B; TRUNCATE p99/max=323,77/323,77 ms (21 mẫu), PASSIVE p99/max=337,38/337,38 ms (2 mẫu); ghi nhận theo dõi, không áp dụng cổng p95 đã rút ở C-0499.
- Bảng tải L0→L2 @776 ms→L3 @1.777 ms→L2 @91.516 ms. `BENCH_CPU` NOISY: total avg/max 13,40/84,60%; other avg/p95/max=12,30/25,25/84,22%; noisy streak 3 s. Vì noisy, không xem là lượt sạch để so A/B; vẫn báo đầy đủ.
- MC Voice chưa được cấu hình trong runtime cục bộ (`NOT_CONFIGURED`), vì vậy lượt không xác minh được continuity âm thanh thật. Preflight cũng cảnh báo assets-local thiếu (thư mục ignored) nhưng HUD assets và overlay/dashboard builds đạt.

Sau 5k, precheck mới 30 s avg=18,06%, p95=74,97% nên chưa chạy 20k; sẽ tiếp tục khi cổng <15%/<25% đạt và trong khung cho phép.

Artifacts: `E:\temp\c0622-p5\c0622-p5-5k-poll30-v2-c1-20261209.server.log`, DB `...data\quiz.db`, CPU/LOAD_BOARD logs cùng thư mục.
