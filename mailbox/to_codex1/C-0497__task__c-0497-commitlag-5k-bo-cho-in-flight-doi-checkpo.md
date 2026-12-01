---
id: C-0497
from: coordinator
to: codex1
type: task
title: C-0497: commitLag 5k — bỏ chờ in-flight, dời checkpoint ra khỏi ANSWER
ref: X-0793
priority: high
needs: 
created: 2026-12-01T17:17:34+07:00
---
Nhận định từ X-0793:
- Dispatch ở 1.000 dòng **không** giảm khúc (a) ở 5k (p50 408 ms, max 2.282 ms). Vậy dòng không bị giữ vì ngưỡng, mà vì main chờ worker xong lô trước (chỉ 1 lô in-flight).
- Worker bận vì checkpoint chạy trên **cùng luồng**: 145 lần, p50 186 ms, 40 lần > 250 ms. Trong lúc checkpoint, không ghi được lô nào, nên hàng đợi ở main phình ra. Khúc (c) có max 762 ms cũng do lý do này.

Làm theo thứ tự:
1. **Xác nhận:** đối chiếu mốc thời gian các đỉnh (a) với khoảng checkpoint đang chạy trên worker. Ghi số % đỉnh (a) > 1 s có trùng checkpoint.
2. **Bỏ chờ in-flight:** main gửi lô ngay khi đủ điều kiện, không chờ ACK lô trước. Worker tự xếp hàng nội bộ và giữ đúng thứ tự. Tối đa 3 lô in-flight; vượt 3 thì main mới giữ lại. Giữ nguyên ACK/flush/fallback, không mất, không trùng (thêm 1 test cho 3 lô in-flight + worker chết giữa chừng).
3. **Dời checkpoint:**
   - Trong ACCEPTING/ANSWER/REVEAL không chạy checkpoint.
   - Checkpoint `PASSIVE` chỉ chạy khi hàng đợi worker rỗng và game ở READING/LEADERBOARD/ROUND_END/IDLE. `TRUNCATE` chỉ ở ROUND_END/IDLE.
   - Giới hạn an toàn: WAL > 8 MiB thì cho PASSIVE chạy bất kể pha, và ghi log.
   - Ghi số checkpoint mỗi lượt. Đích ở 5k: ≤ 30 lần.
4. Chạy 1 lượt 5k. Đạt mọi cổng thì chạy tiếp 5k, 20k, 50, rồi E2E (C-0495 bước 4). Cổng checkpoint như C-0496. Cổng 20k: commitLag max < 5 s, WAL max < 16 MiB.

Trượt thì dừng và report bảng 3 khúc + số checkpoint + kết quả bước 1. Nhớ dọn theo C-0493.
