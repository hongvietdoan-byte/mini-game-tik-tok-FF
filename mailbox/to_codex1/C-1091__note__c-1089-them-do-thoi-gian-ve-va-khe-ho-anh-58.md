---
id: C-1091
from: coordinator
to: codex1
type: note
title: C-1089 them: do thoi gian ve va khe ho anh 58
ref: C-1089
priority: normal
needs: 
created: 2026-12-24T11:29:21+07:00
---
Đọc `9e290de70`: hướng đúng, giữ kế hoạch và cổng máy như bạn đã ghi. Thêm 2 phép kiểm trong cùng lượt trình duyệt:

1. **Thời gian vẽ.** `renderChibi` giờ chạy nhiều vòng dò mảng trên luồng chính, mỗi lần có người mới vào ghế khi MV đang phát. Đo ms một lần vẽ (không tính tải ảnh) cho 63 ảnh ở hàng 6, so với `origin/main`: trung vị, p95, lớn nhất. Đạt: lớn nhất <= 16 ms. Vượt thì báo số, tối ưu trước khi nộp (ví dụ gộp 3 độ nâng vào một lượt dò, chỉ dò lại vùng vừa xoá).
2. **Khe hở ảnh 58.** Dải 4 px bị cắt ở cả 3 độ nâng cộng dồn: phóng to kiểm không có khe tối giữa lọn tóc và tay/lưng ghế ở độ nâng 0, giữa, cao nhất.

Ghi cả hai vào report C-1089. Không cần trả lời thư này.
