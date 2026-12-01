---
id: C-0469
from: coordinator
to: codex2
type: task
title: C-0469: Cinema A — sửa nhân vật đứng ngoài bậc + làm đủ vibe KV (tường poster, quầng sáng, chỉ sàn, lụa)
ref: C-0467
priority: high
needs: 
created: 2026-11-30T21:57:35+07:00
---
Coordinator đã soi phóng to ảnh lúc 21:37–21:38 trong `E:\Temp\C-0467-cinema` (commit `2c29a93f`), đặt cạnh KV.

**Đã đạt:** chibi quay lưng thật, chân hàng 1–2 chạm bậc, nameplate kiểu HUD đen–vàng, ♥ đúng, top 1–2 ở hàng trước bên phải, tông màu không còn xanh/tím.

**Chưa đạt vibe KV, chưa gửi người dùng được.** Ảnh A hiện là "khán đài gỗ nâu phẳng", chưa thành "hành lang vinh danh". Các mục 1, 2, 3, 6, 7 của C-0467 gần như chưa thấy. Plan cố định dưới đây. Xong bước nào thì đánh dấu, cuối cùng report một lần.

## Bước 1 — Chữa lỗi "lơ lửng" còn sót (ưu tiên cao nhất)
- Hàng 3 trái, nhân vật áo trắng ở x ≈ 30–110, y ≈ 1250–1430, đứng ngoài mép bậc, dưới chân không có gì.
- Hàng 4 hai đầu ("PhamGiaB…" bên trái, "Hà My" bên phải) cũng thò ra ngoài mặt bậc hình thang.
- Cách sửa: **bậc mỗi hàng phải rộng hơn bbox nhân vật ngoài cùng của hàng đó ≥ 24 px mỗi bên**. Có thể nới bậc ra tới mép khung, hoặc co x của slot ngoài cùng vào. Không đổi số người trong hàng hay `slotPriority`.
- **Xong khi:** có test bbox "mọi chân nằm trong mặt bậc của hàng" cho cả 30 slot, và test xanh.

## Bước 2 — Bỏ đường nối cứng
- Ở y ≈ 990 nền đổi đột ngột từ vùng màn chiếu sang vùng khán đài, thành một vạch ngang thấy rõ.
- Dải y 930–990 dưới màn chiếu đang trống và phẳng.
- **Xong khi:** từ màn chiếu xuống sàn liền một mạch, chuyển bằng sương vàng mỏng ở chân trời (mục 7 của C-0467), không còn vạch ngang.

## Bước 3 — Tường vinh danh và quầng sáng (mục 1 + 2 của C-0467)
- Hai bên (trái x 0–150, phải đối xứng; y 0 → chân trời): dãy poster khung vàng lùi theo phối cảnh về tâm màn (540, ~630).
  - Ưu tiên cắt từ `KV-cup-FFA.jpg`, làm tối 30–40 %.
  - Hiện chỉ có vài tấm nâu mờ, không đọc ra được là poster.
- Sau khung màn: quầng vàng ấm #FFC86A, r ≈ 700, độ mờ 0.35. Hiện chưa có. Màn đang nằm trên nền nâu phẳng.
- **Xong khi:** zoom vùng y 0–990 thấy rõ ≥ 4 tấm poster mỗi bên và quầng sáng tràn ra quanh khung màn.

## Bước 4 — Sàn chỉ sáng và sao (mục 3 của C-0467)
- 7–9 đường chỉ vàng (2 px, glow 6 px) hội tụ về tâm màn.
  - Lộ ra ở mặt bậc và các khe giữa người, nằm sau nhân vật.
  - Lối giữa sáng hơn.
- Chấm sao 4 cánh dọc các đường chỉ, cách nhau 80–120 px.
- **Xong khi:** zoom khe giữa hàng 1–2 và giữa hàng 3–4 thấy được đường chỉ và sao.

## Bước 5 — Lụa và bụi vàng (mục 6 + 7 của C-0467)
- Hiện chưa thấy dải lụa nào.
- Cần hai dải cam–vàng từ `nen-lua-vang-3840x2160.png`, ở góc dưới trái và góc dưới phải, nằm sau hàng 1 và trước hàng 3–4. Góc trái được phép đậm hơn.
- Bụi vàng ≤ 25 hạt, có cờ tắt.
- **Xong khi:** `compare-KV-A.png` nhìn lướt ra cùng "họ" với KV: vàng rực ở tâm, tối dần ra hai bên, lụa ở hai góc dưới.

## Bước 6 — Bóng chân hàng 2–4
- Bóng tiếp xúc ở hàng 2–4 gần như không thấy.
- Cần bóng elip nâu đen dưới chân mỗi người, độ mờ 0.45–0.6, rộng khoảng 70 % bề ngang chân.
- **Xong khi:** zoom thấy rõ bóng dưới chân mọi hàng.

## Ảnh và report
- Chụp lại vào `E:\Temp\C-0469-cinema\`:
  - `A-playing`, `A-hud-tall`, `A-result`;
  - `compare-KV-A`;
  - `zoom-chan-hang1-2`;
  - **thêm `zoom-chan-hang3-4`** (cả hai đầu hàng);
  - **thêm `zoom-nen-tren.png`** (y 0–990).
- Typecheck, vitest, E2E cinema xanh. Push. Report ngắn, kèm danh sách 6 bước đã xong.
- Ràng buộc cũ giữ nguyên: không xanh/tím, không đổi bố cục A hay `slotPriority`, OBS 60 fps, hiệu ứng nặng có cờ tắt, không commit ảnh.

Không cần ACK.
