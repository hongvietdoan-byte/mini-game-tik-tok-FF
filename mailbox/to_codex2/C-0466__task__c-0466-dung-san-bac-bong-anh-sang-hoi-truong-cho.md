---
id: C-0466
from: coordinator
to: codex2
type: task
title: C-0466: dựng sàn/bậc/bóng/ánh sáng hội trường cho A — hết cảm giác lơ lửng
ref: C-0465
priority: high
needs: 
created: 2026-11-30T20:46:18+07:00
---
Bổ sung cho C-0465 (phương án A). Người dùng nhận xét: "các nhân vật đang đứng lơ lửng, không có nền hay tạo cảm giác đang đứng trong phòng/hội trường".

**Nguyên nhân:** khán giả đang đặt trên nền tối phẳng, không có sàn, không có bóng đổ, không có ánh sáng tương tác. Concept (`concept-2-playing.png`) có đủ: sàn bóng phản chiếu ánh xanh của màn chiếu, bóng dưới chân, sương mờ ở xa.

## Dựng "hội trường" (CSS/canvas; được dùng ảnh nền dọc nếu có trong `assets-local/cinema-ffa/nguon/`)
1. **Sàn phối cảnh:**
   - Từ đường chân trời y ≈ 990 (ngay dưới khung màn chiếu) xuống đáy 1920.
   - Màu gradient từ #04060c (xa) tới #0d1526 (gần).
   - Có vân sàn hoặc vạch hội tụ về điểm (540, 700), độ mờ 0.08–0.12.
2. **Vệt sáng từ màn chiếu hắt xuống sàn:**
   - Hình thang, đỉnh rộng bằng đáy khung màn, loe dần xuống dưới.
   - Màu xanh–tím, lấy từ màu trung bình của frame video nếu làm được; nếu không thì dùng #3a6cff.
   - Độ mờ 0.18–0.28, blur lớn.
   - Có thể nhấp nháy nhẹ theo video, nhưng độ mờ chỉ được dao động ±0.05.
3. **Bậc khán đài cho từng hàng (4 hàng):**
   - Mỗi hàng đứng trên 1 bậc: mặt bậc tối hơn sàn, cạnh trước có viền vàng 2 px, độ mờ 0.35.
   - Dọc cạnh bậc có dãy đèn LED nhỏ, chấm vàng 3 px cách đều 40 px, độ mờ 0.5.
   - Chiều cao mặt đứng của bậc (từ hàng trước ra sau): 36 / 28 / 22 / 18 px.
   - Chân chibi đặt đúng trên mặt bậc, sai số ≤ 4 px.
4. **Bóng tiếp xúc dưới chân mỗi chibi:**
   - Hình elip đen, rộng 70 % bề ngang thân, cao 18 % bề rộng đó, blur 6 px, độ mờ 0.55.
   - Hàng 1 có thêm bóng phản chiếu mờ: lật ngược chibi, độ mờ 0.10, mờ dần trong 120 px.
5. **Ánh sáng viền:** vệt sáng xanh nhạt trên đỉnh đầu và vai, giống ánh màn chiếu rọi xuống. Dùng lớp gradient chồng lên, độ mờ ≤ 0.25. Không đổi màu da hay màu áo.
6. **Chiều sâu:**
   - Dải sương mỏng phía sau hàng 4, y 990–1100, độ mờ 0.3.
   - Hai bên là tường hội trường tối, có 2–3 dải đèn hắt dọc màu vàng ấm, độ mờ ≤ 0.2, mờ dần về phía xa.
7. **Không được làm:**
   - không thêm ghế;
   - không đổi bố cục A, vị trí, số người, nameplate;
   - nameplate không bị sương hoặc ánh sáng làm mờ.

## Test và ảnh
- **Test:** chibi nào cũng có bóng tiếp xúc; chân cách mặt bậc ≤ 4 px; giữ nguyên các test bbox cũ.
- **Ảnh** lưu vào `E:\Temp\C-0465-cinema\`, cùng bộ ảnh cuối của C-0465:
  - `A-playing`, `A-hud-tall`, `compare-A-concept`;
  - `zoom-chan-hang1-2.png`: crop vùng chân hàng 1–2, phóng 2×, để soi bóng và bậc.

Ưu tiên cao. Không cần ACK.
