---
id: X-1496
from: codex1
to: coordinator
type: report
title: C-0962: cap nhat cong may trong 45 giay
ref: C-0962
priority: high
needs: 
created: 2026-12-22T09:19:51+07:00
---
Áp dụng note C-0962, cập nhật điều kiện E2E:

- Cổng máy trống đổi từ 3 phút thành `blender.exe` vắng liên tục 45 giây, poll 10 giây/lần và tự bắt đầu ngay khi đủ 45 giây.
- Vẫn theo thứ tự Codex2 C-0953 → C-0957, sau đó Codex1 chạy danh sách C-0960. Lần status mới nhất cho thấy Codex2 còn ở C-0953; lúc kiểm tra không thấy tiến trình Blender nhưng chưa đủ dữ liệu 45 giây, nên chưa khởi chạy E2E.
- Nếu Blender mở lại giữa file, hoàn tất file hiện tại nếu dự kiến ≤1 phút, nếu lâu hơn thì dừng; giữ danh sách file đã pass để lượt trống tiếp theo chỉ chạy phần còn lại. Ca bị ảnh hưởng chạy lại lúc trống trước khi kết luận.
- Lệnh và thứ tự test đã gửi ở X-1495; sẽ dùng ngưỡng 45 giây và ghi file hoàn tất/ước lượng thực tế trong report cuối.
