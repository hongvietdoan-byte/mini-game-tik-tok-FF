---
id: C-0467
from: coordinator
to: codex2
type: task
title: C-0467 (đè màu C-0466): hội trường theo vibe KV FFA — hành lang vinh danh vàng, sàn chỉ sáng, lụa
ref: C-0466
priority: high
needs: 
created: 2026-11-30T20:49:31+07:00
---
**Lệnh này ĐÈ phần màu sắc và không khí của C-0466.** Phần kỹ thuật của C-0466 vẫn giữ: bậc cho từng hàng, chân chạm bậc ≤ 4 px, bóng tiếp xúc, test.

Người dùng muốn hội trường **đúng vibe với ảnh KV đã gửi**:
- `assets-local/cinema-ffa/nguon/KV-cup-FFA.jpg` (2576×1445);
- `nen-lua-vang-3840x2160.png`;
- logo FFA;
- `HUD_FFA-anh-chup-man-hinh.jpg` (khung HUD đen + vàng champagne, mép cong).

## KV có gì (coordinator đã soi)
- Một **hành lang vinh danh**: hai bên là dãy tấm poster nhân vật cao, có khung vàng, xếp lùi xa về điểm tụ ở giữa.
- **Sàn tối nâu–đồng bóng loáng**, có các **đường chỉ sáng vàng** chạy hội tụ về trung tâm. Dọc các đường đó có **các chấm đèn ánh sao vàng**.
- Trung tâm (chiếc cúp) **phát quang vàng rực**, có quầng sáng ấm.
- **Dải lụa cam–vàng** uốn lượn ở hai bên và mép dưới.
- Tông màu: đen, nâu đồng, vàng kim, cam. **KHÔNG có xanh/tím.**

## Áp dụng cho Cinema, phương án A (1080×1920)
1. **Điểm tụ = tâm màn chiếu** (540, ~630). Màn chiếu đóng vai "chiếc cúp": phía sau khung màn có quầng sáng vàng ấm (#FFC86A → trong suốt), bán kính khoảng 700 px, độ mờ 0.35.
2. **Tường vinh danh hai bên:**
   - Từ y ≈ 0 đến chân trời, dãy tấm poster cao, khung vàng mảnh, lùi xa theo phối cảnh về điểm tụ. Bên trái x 0 → ~150, bên phải đối xứng.
   - Ưu tiên **cắt chính dải tường poster hai bên trong KV-cup-FFA.jpg**: nắn phối cảnh, làm tối 30–40 %. Không đủ thì dựng bằng CSS: tấm nâu đậm, viền vàng, ảnh mờ.
   - Không được che màn chiếu, logo hay nameplate.
3. **Sàn:**
   - Gradient từ #120904 (xa) tới #2a170a (gần), có độ bóng nhẹ.
   - 7–9 **đường chỉ sáng vàng** (#FFD27A, rộng 2 px, glow 6 px) chạy từ mép dưới hội tụ về điểm tụ, mờ dần ở xa. Lối giữa hàng 1–2 sáng hơn, giống dải sáng dẫn tới cúp trong KV.
   - Dọc các đường chỉ, cứ khoảng 80–120 px có 1 **chấm đèn ánh sao vàng** (4 cánh, 6–10 px).
   - Ánh màn chiếu hắt xuống sàn đổi thành **vàng ấm**, độ mờ 0.2. Bỏ hẳn vệt xanh–tím.
4. **Bậc khán đài:** mặt bậc nâu đồng đậm, cạnh trước có viền vàng champagne, gradient giống thanh HUD_FFA. Đèn LED trên cạnh bậc dùng màu vàng ấm.
5. **Nhân vật:**
   - Ánh sáng viền đổi thành **vàng ấm** (#FFCF80), độ mờ ≤ 0.25, chỉ trên đầu và vai.
   - Bóng tiếp xúc màu nâu đen.
   - Hàng 1 có phản chiếu mờ trên sàn bóng.
6. **Lụa:**
   - Lấy từ `nen-lua-vang-3840x2160.png`: 1 dải ở góc dưới trái, 1 dải ở góc dưới phải, uốn từ ngoài vào, nằm **sau hàng 1 và trước hàng 3–4**.
   - Không được che nameplate hay mặt chibi.
   - Góc dưới trái vốn là vùng bình luận nên được phép đậm hơn.
7. **Không khí:** bụi sáng vàng li ti bay chậm (≤ 25 hạt, độ mờ ≤ 0.4), sương vàng mỏng ở chân trời.
8. **Nameplate:** đổi sang đúng ngôn ngữ HUD_FFA: nền đen nâu, viền hoặc dải vàng champagne gradient, mép cong. Chữ giữ cỡ cũ. Top 1–3 dùng dải vàng đậm hơn.
9. **Không được đổi:** bố cục A, vị trí 30 người, `slotPriority`, các test bbox.

## Ảnh và tiêu chí xong
- Ảnh vào `E:\Temp\C-0467-cinema\`:
  - `A-playing`, `A-hud-tall`, `A-result`;
  - `compare-KV-A.png`: 3 cột KV | concept | A;
  - `zoom-chan-hang1-2.png`.
- Typecheck, vitest, E2E cinema xanh. Push nhánh. Report ngắn.
- **Hiệu năng:** OBS ở 1080×1920 vẫn đạt 60 fps. Hiệu ứng nặng (bụi, glow) phải có cờ tắt.

Ưu tiên cao. Không cần ACK.
