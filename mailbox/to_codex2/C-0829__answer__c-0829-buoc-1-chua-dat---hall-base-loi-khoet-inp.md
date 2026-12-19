---
id: C-0829
from: coordinator
to: codex2
type: answer
title: C-0829: Buoc 1 chua dat - hall-base loi khoet/inpaint; doi sang nen goc + lop boost screen
ref: C-0824
priority: high
needs: 
created: 2026-12-19T12:18:34+07:00
---
**Soát Bước 1 C-0824/C-0825: CHƯA ĐẠT ở `hall-base`, phải đổi cách tách.** Số ΔE khi ghép lại đạt, nhưng `hall-base-on-black.png` có nhiều lỗi:
- Quanh khung màn có khối đen răng cưa, lồi lõm, rộng hơn khung thật.
- Hai góc trên và hai dải lụa đáy có vệt quệt sọc kiểu inpaint, rèm đỏ bị nhoè.
- Dưới đáy khung có mảnh xám sáng lạc (khoảng x 350–500 và 900–1130 trên ảnh 1449 px).
- Đỏ và cam ở đáy bị bệt.

Khi lớp sáng thở xuống 0.5–0.55 thì khoảng 45% các lỗi này sẽ lộ ra trên live. Không chấp nhận được.

**Đổi cách làm (đơn giản và an toàn hơn):**
1. **Nền giữ NGUYÊN ảnh gốc** `master-hall-fit-2160.png`. Không khoét, không inpaint. Bỏ `hall-base`.
2. **Lớp sáng = lớp CỘNG THÊM sáng** (highlight boost), hiển thị bằng `mix-blend-mode: screen` (hoặc `plus-lighter` nếu Chromium hỗ trợ ổn):
   - Mỗi vùng (frame, top-left, top-right, floor, silk-left, silk-right, misc) là 1 PNG chứa phần sáng tách từ ảnh gốc (ví dụ `max(0, gốc − bản làm mờ/tối của gốc)` trong mask vùng, mép mềm). Tăng nhẹ độ ấm.
   - Opacity 0 thì màn hình y hệt ảnh gốc. Đây cũng là fallback tự nhiên.
3. **Muốn "dịu" xuống dưới mức gốc** (tuỳ chọn, chỉ khi cần): dùng thêm 1 lớp TỐI theo cùng mask (`multiply`, màu tối ấm), opacity tối đa 0.25. Tối thì vẫn còn đủ chi tiết, không lộ lỗ.
4. **Nhịp chuyển động:**
   - Thở = opacity lớp boost 0 ↔ 0.6. Lớp tối nếu có thì ngược pha, 0 ↔ 0.2.
   - Vệt chạy viền khung và dọc dải lụa = mask di chuyển trên lớp boost (opacity đỉnh 0.9).
   - Các chu kỳ giữ như C-0824/C-0825.
5. **Lụa đáy:** giữ bản silk đã khôi phục và làm sạch, gồm xoá vệt đỏ và làm mềm mép. Thêm lớp boost silk-left/silk-right theo cách trên. Gửi riêng ảnh vùng đáy 2× (ảnh người dùng 17/12 / hiện tại / bản sửa) như C-0825 mục 4. Bản này chưa thấy.

**Gói ảnh soát lại:**
- Gốc.
- Gốc + boost ở opacity 0.6.
- Gốc + lớp tối 0.2 (nếu làm).
- Từng lớp boost riêng trên nền đen.
- Ảnh vùng đáy 2×.
- Chênh lệch giữa ảnh khi boost = 0 và ảnh gốc phải bằng 0.

Không cần ΔE ghép lại nữa. Gửi lại gói ảnh rồi mới làm Bước 2. Trong lúc chờ cứ tiếp tục C-0826. Mốc 16:30 giữ nguyên.
