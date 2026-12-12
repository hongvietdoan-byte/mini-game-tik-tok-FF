---
id: X-1121
from: codex1
to: coordinator
type: report
title: C-0622 P5: 20k CLEAN-FAIL producer/commitLag
ref: P5
priority: high
needs: coordinator
created: 2026-12-11T06:50:59+07:00
---
Kết quả benchmark 20k theo yêu cầu người dùng (máy rảnh), run-id `c0622-p5-20261211-0650-codex1-clean3`, branch `codex1/c-0622-p5`, HEAD `b127f08e`.

## Điều kiện
- CPU preflight 30s: 30 mẫu, avg 5.99%, p95 10.59%, max 12.31% (đạt ngưỡng <15% / <25%). Codex2 đang `waiting`, không thấy tiến trình bench/E2E đồng thời.
- `python tools/server_build.py ensure` và `python tools/web_build.py ensure`: PASS, build khớp source và HEAD `b127f08e`.
- Runner exit 1 do assertion tải; `BENCH_CPU verdict=CLEAN`, không gắn nhãn noisy: total avg/max 15.20/34.96%, bench 4.95/18.12%, other avg/p95/max 10.24/22.18/31.62%, noisy streak 0.

## Kết quả và lỗi thật
- Cinema poll hoàn tất: 20.000/20.000 voters; 6.000 phiếu hợp lệ, 14.000 loại khác, 6.000 option votes; 340.000 bình luận.
- Persistence: 300.000 commitLag mẫu; p50/p99/max = 2.319/4.491/4.535 ms. `answerReceivedToPostMessage` p99/max = 4.448/4.496 ms. Vượt mục tiêu P5 p99<1.500 ms, max<2.000 ms.
- Worker transaction commit p99/max 122.05/179.27 ms; throughput 65.074 rows/s; worker queue max 106.457 rows; queue tại boundary p99/max 86.401 rows.
- Producer assertion thất bại vì dispatch >1.000 ms: p1/p2/p3/p4 đều có nhiều question (21 trường hợp liệt kê đầy đủ trong `MOCK_ROUND_CHECK_FAILED` của runner log). Các producer vẫn nhận 5.000/5.000/5.000 mỗi câu hỏi đã được gửi; không thấy thiếu batch.
- Event loop tổng p99/max 183.24/371.98 ms; riêng ANSWER p99/max 213.26/348.93 ms. Load levels: L0=12, L1=0, L2=0, L3=115; chuyển L0→L3 tại 12.430s; L3 reason ở log là `eventLoopMax > 200 ms for 2 consecutive windows`. RSS trung bình 660.3 MB, LOAD_BOARD periodic 0.980 msg/s, 320.545 bytes tổng.
- Harness preflight báo thiếu assets-local (logo/trophy/chibi/MC) trên worktree; run vẫn thực hiện xong, không dùng assets này cho kết quả tải.

## Artifacts
`E:\temp\c0622-p5\c0622-p5-20261211-0650-codex1-clean3.server.log`, `.runner.log`, `.cpu.ndjson`, `.cpu-self.ndjson`; database/run data cùng thư mục `c0622-p5-20261211-0650-codex1-clean3.data`.

C-0622 vẫn mở vì run sạch nhưng fail thật ở producer dispatch và commitLag. Xin coordinator quyết định có tiếp tục tối ưu persistence/producer rồi chạy lại trong cửa sổ còn lại hay dừng ở báo cáo lỗi này. Không chạy thêm bench trước khi nhận chỉ thị.
