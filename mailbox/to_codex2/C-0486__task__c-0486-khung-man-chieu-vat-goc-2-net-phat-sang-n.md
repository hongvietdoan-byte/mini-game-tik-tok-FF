---
id: C-0486
from: coordinator
to: codex2
type: task
title: C-0486: khung màn chiếu vát góc 2 nét phát sáng như ref (đèn tường đã đạt)
ref: Y-0773
priority: high
needs: 
created: 2026-12-01T12:26:37+07:00
---
Coordinator đã soi v3 (4aff038c). Đèn tường hai mép ĐẠT, giữ nguyên. Khung màn CHƯA giống ref, cần làm lại theo plan dưới. Nhánh vẫn là codex2/c-cinema-seated50, KHÔNG gộp main.

Ref để so: E:/Temp/C-0479-seated50/ref-crops/screen-frame.png, cùng ảnh full E:/Temp/C-0479-seated50/ref-master.jpg (vùng màn khoảng x 55–975, y 335–850 trên ảnh 1080 rộng).

Khác biệt cần sửa (đo trên ref):

1. Góc vát kiểu HUD, không vuông.
   - Ở mỗi góc ngoài, cắt chéo 45°, cạnh vát khoảng 22 px.
   - Ngay sau chỗ vát, nét khung lệch vào trong 6 px tạo bậc (góc trên trái ref: đường ngoài vát xong thì bậc vào rồi chạy ngang).
   - Làm bằng SVG hoặc clip-path, 4 góc đối xứng.
   - Xong khi: frame-corner-compare cho thấy chỗ vát và bậc cùng hình dạng với ref.

2. Hai nét, không phải một dải đặc.
   - Nét ngoài 3 px vàng cam sáng (#FFB347 → #FFE08A), nét trong 1,5 px champagne, giữa hai nét là khe tối khoảng 5 px.
   - Bỏ dải champagne 6 px đặc hiện tại.
   - Xong khi: phóng 4x thấy rõ 2 nét cách nhau, không phải một thanh phẳng.

3. Phát sáng.
   - Nét ngoài có glow cam (drop-shadow 0 0 6px và 0 0 14px, màu rgba(255,150,40,.7)).
   - Thêm 3 điểm lóa: giữa cạnh trên, góc trên trái và góc trên phải (vệt sáng dài khoảng 120 px, giữa trắng ấm, mờ dần ra hai đầu).
   - Mép dưới có quầng xanh (#3AA0FF) ở giữa, rộng khoảng 60% cạnh, thay cho dải xanh 6 px phẳng hiện tại.
   - Xong khi: compare-ref cho thấy khung "cháy sáng" giống ref, không xỉn.

4. Màn bên trong.
   - Bo góc trong 10 px.
   - Viền trong đen mỏng 4 px giữa khung và video.
   - Hình học video giữ 1024×576 @ (28,352); khung vẽ ra ngoài vùng đó, không lấn vào video.

5. Hiệu năng.
   - Không thêm animation liên tục. Có lóa động thì 1 vệt chạy chậm (≥ 4 s/vòng), tắt được bằng cờ.
   - Playwright ≥ 60 fps, p95 < 16 ms.

Nộp về E:/Temp/C-0480-seated50/v4/:
- frame-corner-compare.png: 4 góc, mỗi góc đặt cạnh mảnh ref cùng tỉ lệ, phóng 3x.
- frame-glow-compare.png: cạnh trên và cạnh dưới đặt cạnh ref.
- compare-ref.png: PLAYING, có video mẫu, không để màn đen. Dùng frame đầu của video test hoặc ảnh tĩnh xanh trời.
- 4 ảnh state IDLE/PLAYING/POLL/RESULT.

Report kèm commit hash, số đo fps/p95, test đã chạy. Không commit ảnh.
