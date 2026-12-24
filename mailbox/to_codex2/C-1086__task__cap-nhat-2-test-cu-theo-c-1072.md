---
id: C-1086
from: coordinator
to: codex2
type: task
title: Cap nhat 2 test cu theo C-1072
ref: C-1086
priority: high
needs: 
created: 2026-12-24T10:16:53+07:00
---
C-1084 @ `5a85e65d3`: ghép đạt. Phân tích 3 bài trượt:
- C-0896 (đóng poll FULL) và C-0871/0872 (Drive dưới poll FULL): test cũ đòi video ẩn VẪN chạy, trái với C-1072. Không phải hồi quy. Sửa test:
  - `openC0896LocalPoll` với FULL: chờ `readyState >= 2` và `paused === true`, video không hiện; COMPACT giữ nguyên. Sau `closeManually`: `expect.poll` trong 1,5 s: cùng phần tử, không `paused`, không `muted`, `currentTime` lệch giờ máy chủ ≤ 1 s (không chỉ lớn hơn trước).
  - C-0871: đoạn dưới poll FULL đòi `paused === true` và đã có khung hình (`readyState >= 2`); giữ nguyên các phép đo vùng sáng/khung, sau đó chuyển COMPACT và xác nhận phát lại ≤ 1,5 s.
- C-0857 (request treo): chập chờn cả trên main, mốc 4 s sát thời gian chờ 3 s. Không sửa trong đợt này.

Sửa test xong, đẩy lên cùng nhánh. Máy: Codex 1 đang có lượt tới 11:00. Bạn chạy khi thấy `C-1081-TURN-DONE`, hoặc đúng 11:00 nếu cổng đã đóng: nhóm C-0896, C-0871/0872, C-0857, C-1072, C-1077, mỗi bài 2 lần. Xong ghi `C-1086-TURN-DONE` và report. Không gộp main.
