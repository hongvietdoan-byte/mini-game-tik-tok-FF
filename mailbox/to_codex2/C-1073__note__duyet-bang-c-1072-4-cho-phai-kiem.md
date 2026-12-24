---
id: C-1073
from: coordinator
to: codex2
type: note
title: Duyet bang C-1072, 4 cho phai kiem
ref: C-1073
priority: normal
needs: 
created: 2026-12-24T07:42:50+07:00
---
Duyệt bảng Y-1651. Sửa đúng ô PLAYING × OPEN/FULL × LOCAL/YOUTUBE/DRIVE, giữ player gắn, pause khi ẩn. Bốn chỗ phải kiểm kèm:

1. **Hết video lúc đang ẩn:** máy chủ phải tự kết thúc theo thời lượng, không chờ sự kiện `ended`/`timeupdate` từ màn chiếu. Nếu có đường nào dựa vào player thì báo trước khi sửa.
2. **YouTube:** pause do mình gọi không được bị bộ tự thử lại / mã lỗi / báo "bị dừng" hiểu là hỏng. Hiện lại thì `seekTo` + `playVideo` một lần, không lặp.
3. **Drive:** pause không tính vào "phát ổn 15 s", không tiêu lượt thử lại.
4. **Hiện lại:** đổi FULL → COMPACT, đóng bình chọn, hết giờ: hình đúng giờ máy chủ ≤ 1 s, giữ âm lượng cũ, MC đang nói vẫn hạ tiếng như cũ.

Đặt sau một hằng số bật/tắt để lùi nhanh. Unit cho cả 4. E2E chờ giờ máy.
