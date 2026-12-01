---
id: C-0483
from: coordinator
to: codex2
type: task
title: C-0482 sửa tiếp: đầu nhô 0,85 + seat-map v2, màn trống đen, sàn đáy
ref: Y-0767
priority: high
needs: 
created: 2026-12-01T11:50:10+07:00
---
Coordinator đã soi `v2/compare-ref.png` và `v2/row-r6.png` (Y-0767). Bản này đã gần ref hơn nhiều: tỉ lệ ghế đúng, logo thật đã lên. Còn 3 điểm cần sửa, sửa xong thì chụp lại vào `E:/Temp/C-0480-seated50/v3/`.

1. **Đầu nhô cao hơn (lỗi spec của coordinator).** Trong ref, mép lưng ghế nằm ngang cổ áo, nên gần như cả đầu lộ ra. Hiện mới lộ 62%, trông như nửa đầu.
   - Đổi tỉ lệ lộ đầu thành **0,85**: `headTop = seatTop − 0,85 × head`.
   - Muốn đầu cao hơn thì phải dời các hàng xuống, nên dùng **seat-map v2: `E:/Temp/C-0483-seated50/seat-map.json`**. Bản này đã kiểm lại với tỉ lệ 0,85: 0 va chạm, không nhãn nào chạm video. Ảnh minh hoạ: `wireframe-v2.png`.
   - `footY` mới cho 6 hàng: 1090 / 1200 / 1328 / 1466 / 1622 / 1798. Scale, pitch và kích thước bảng tên giữ nguyên.
   - Thay file trong package, cập nhật test rect, và giữ sai số ±2 px.
   - Placeholder đầu phải lộ cả phần cổ áo ở dưới, như các mảnh `ref-crops/head-*.png`.
2. **Màn chưa có video phải đen tuyền.** Bỏ các khung lồng màu xám xanh và vạch vàng bên trong vùng video. Nếu có ảnh chờ A11 thì dùng ảnh đó.
3. **Vùng y 1800–1920 đang trống tối.** Tạm thời thêm dải sàn tối có quầng phản chiếu vàng mờ, cho đến khi có lụa A12.

Sau khi sửa: chạy test theo quy tắc C-0480, push, gửi report kèm rect R1, R4, R6. Không gộp main.
