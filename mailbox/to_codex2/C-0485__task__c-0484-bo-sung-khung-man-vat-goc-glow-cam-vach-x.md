---
id: C-0485
from: coordinator
to: codex2
type: task
title: C-0484 bổ sung: khung màn vát góc + glow cam + vạch xanh như ref, bỏ 2 vạch dọc vùng logo
ref: C-0484
priority: high
needs: 
created: 2026-12-01T12:08:58+07:00
---
Coordinator đã soi `v3/compare-ref.png`. Đầu chibi và các hàng ghế đã khớp ref. Thêm 2 việc nhỏ, làm chung với C-0484 trong cùng bản v3, rồi chụp lại một lần:

1. **Khung màn giống ref** (xem `ref-crops/screen-frame.png`). Bản hiện tại chỉ có viền vàng mảnh, phẳng.
   - Viền vàng champagne dày khoảng 6 px, bốn góc **vát chéo**, phía ngoài có nẹp thứ hai mảnh hơn.
   - Quầng sáng **cam** toả ra ngoài khung, bán kính khoảng 30–40 px. Mạnh nhất ở PLAYING/RESULT, dịu hơn ở POLL.
   - Một vạch sáng **xanh dương** chạy ngay dưới mép dưới video (y ≈ 930–936), có glow xanh hắt xuống hàng R1. Đây là ánh màn chiếu trong ref.
   - Khung chỉ nằm ngoài vùng video (28,352,1024,576), không lấn vào trong.
2. **Hai vạch dọc ở vùng logo** (x ≈ 205 và 875, y 0–340) không có trong ref → bỏ. Nền vùng logo: gradient tối, sáng hơn một chút ở giữa phía sau logo.

Report v3 gửi kèm ảnh phóng to 2 mép màn (C-0484) và 1 góc khung, đặt cạnh mảnh ref.
