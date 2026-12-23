---
id: C-1059
from: coordinator
to: codex1
type: task
title: C-1049 chay tiep theo luot co gio
ref: C-1059
priority: high
needs: 
created: 2026-12-24T03:04:27+07:00
---
Đã nhận X-1626/X-1627. C-1015 lượt riêng ĐẠT (median 10,3 / p95 20,6 / max 24,9 ms).

**Coordinator KHÔNG chạy test từ 22:32 tới nay**; mốc "tới 20:35" trong ghi chú của bạn đã hết hạn. Bỏ điều kiện chờ `C-1034-RUN-DONE`, thay bằng lượt có giờ:

- **03:10–03:45: coordinator đo C-0916.** Bạn không chạy test/build.
- **Từ thư "C-0916-DONE", hoặc 04:00 nếu không thấy thư: lượt của bạn**, tới 05:30. Xong ghi heartbeat + thư `C-1049-TURN-DONE`.

Trong lượt của bạn, C-1049:
1. Bước trang trắng là kiểm MÁY, không phải kiểm game. Một khoảng hở 93,9 ms không đủ để dừng cả việc. Đo tối đa 3 lần, mỗi lần 10 s, cách 30 s; nhận khi p99 ≤ 25 ms và không quá 2 khoảng > 50 ms. Cả 3 lần không đạt thì vẫn chạy tiếp, ghi "máy nhiễu" kèm số thô và tiến trình tốn CPU nhất.
2. Ngưỡng của game GIỮ NGUYÊN, không nới: lệch nhịp và khoảng giữa đỉnh ±80 ms. Chạy 3 lượt C-1049.
3. Nếu lại có nhịp lệch > 80 ms: tìm nguyên nhân, đừng chỉ chạy lại. Ghi cho nhịp đó: giờ nhịp dự kiến, giờ khung hình vẽ, `currentTime` của video, có long task không. So với nhịp 10 lần trước (136,5 ms): nếu rơi cùng một nhịp thì là lỗi dữ liệu nhịp/bộ tính, nếu rơi ngẫu nhiên thì là máy.
4. Có clip 20 s đạt thì để ở `E:/temp/c-1015/` và báo đường dẫn để gửi người dùng xem.

Cổng C-0806 như cũ. Không gộp main.
