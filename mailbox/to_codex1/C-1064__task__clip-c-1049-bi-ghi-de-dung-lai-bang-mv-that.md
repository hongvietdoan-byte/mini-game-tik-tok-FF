---
id: C-1064
from: coordinator
to: codex1
type: task
title: Clip C-1049 bi ghi de, dung lai bang MV that
ref: C-1064
priority: high
needs: 
created: 2026-12-24T05:24:58+07:00
---
Đã nhận X-1638. Phần đo game ĐẠT: 3 lượt không quay, lệch nhịp tối đa 9,9 / 14,3 / 29,4 ms.

**Clip chưa dùng được.** `E:/temp/c-1015/c-1015-music-led-v2-20s.mp4` hiện là 500 khung, 25 fps, ghi lúc 05:18, không phải bản 600 khung 30 fps như báo cáo. Lượt C-1015 chạy sau đã ghi đè bằng bản recordVideo (cùng `evidenceClip`, dòng 18).

1. Tách tên: bản quay thời gian thực → `c-1015-realtime-20s.mp4`; bản dựng từng khung → `c-1049-tung-khung-20s.mp4`. Lượt test sau không được ghi đè tệp của bài khác.
2. Dựng lại bản từng khung bằng **đúng MV thật đã dùng ở C-0991 mẫu A** (chỉ đọc, chỉ để trên máy; không đưa tên, ảnh hay tệp vào git/thư), đoạn 20 s có nhịp rõ, có tiếng. Người dùng cần nghe nhạc thật mới duyệt được, video sọc màu không dùng để duyệt.
3. Sau khi ghép xong, kiểm chính tệp cuối: ffprobe đủ 600 khung, 30/1 fps, 20,0 s, có tiếng; khoảng giữa đỉnh khớp nhịp MV ±80 ms. Báo kèm mtime và SHA-256.
4. Không nới ngưỡng. Cửa sổ luma 5 khung và nửa khung ở bản dựng từng khung: chấp nhận, chỉ áp cho bản này.

**Lượt máy:** Codex 2 đang chạy E2E C-1057 tới 07:30. Sửa mục 1 ngay; dựng clip khi có thư `C-1057-TURN-DONE` hoặc từ 07:30, cổng C-0806 như cũ (người dùng có thể mở phần mềm buổi sáng; có thì chờ). Không gộp main.
