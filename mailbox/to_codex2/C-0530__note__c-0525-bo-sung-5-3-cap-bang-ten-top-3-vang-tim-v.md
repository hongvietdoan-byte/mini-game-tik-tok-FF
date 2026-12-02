---
id: C-0530
from: coordinator
to: codex2
type: note
title: C-0525 bổ sung 5: 3 cấp bảng tên (Top 3 vàng + tim, VIP vương miện, khán giả không ký hiệu)
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T09:17:25+07:00
---
Bổ sung thứ 5 cho C-0525 — **3 cấp bảng tên**. Người dùng đã duyệt phương án. Làm cùng nhánh luật ghế.

## Mẫu đích (coordinator dựng bằng chính compose2, chỉ đổi phần bảng tên)
`assets-local/cinema-ffa/v2-seated50/layout/`:
- `phase2-video-tier3.png`: ảnh đích. Các phần khác bảng tên khớp pixel với `phase2-video-v2.png`.
- `layout-tier3.json`: bbox `plate` mới cho cả 50 ghế.
- `compose_tier.py`: code vẽ, xem khối `if top:` ở phần nameplates.

## Luật hiển thị
| Cấp | Ai | Bảng tên |
|---|---|---|
| **Top 3** | 3 người điểm cao nhất ĐANG ngồi VIP | Nền gradient vàng: trên (255,214,110), dưới (225,154,40). Viền (255,240,190), dày 1 px ở hàng 4, 2 px ở hàng 5. Chữ (45,22,5). Ký hiệu ♥ (200,20,45) thay ♛. Quầng sáng vàng tĩnh (255,190,60, alpha≈0,6, blur 7 px, lan 4 px), KHÔNG nhấp nháy, KHÔNG chạy liên tục. |
| **VIP** | 12 ghế VIP còn lại | Như mẫu C-0500: nền đen, viền vàng, ♛. |
| **Khán giả** | Hàng 1–3 và hàng 6 | Nền đen, viền vàng, **không ký hiệu**. Bề rộng = lề + chữ + lề (`crownWidth = 0`, tối đa vẫn `horizontalStep − 8`). Tên dài hiện đủ hơn trước (ví dụ QuanSniper, LinhChi_FF). |

- `nameplateFor` nhận thêm `tier: 'top' | 'vip' | 'audience'`. Bề rộng tính lại đúng công thức với crown = 0 cho audience. Ghế giữ nguyên vị trí theo chiều dọc và tâm x.
- **Chọn Top 3:** tính ở server mỗi tick, lấy từ người đang ngồi VIP, theo điểm. Người mới chỉ thay một người đang giữ Top 3 khi điểm hơn ≥ 10% VÀ hơn ≥ 2 điểm, và người đang giữ đã giữ ≥ 30 s. Snapshot ghế thêm `tier`. Chưa đủ 3 người VIP thì có bao nhiêu xếp bấy nhiêu.
- Khi đổi cấp: chỉ đổi style tại chỗ, nhạt dần trong 400 ms. Không di chuyển, không nảy.
- Áp dụng ở mọi trạng thái (PLAYING/IDLE/POLL/POLLC/RESULT) và mọi mức đèn phòng C-0505. Bảng tên Top 3 không bị làm tối như các bảng khác.

## Test
23. Unit `nameplateFor`: audience "An" ở R6 có width = ceil(2·pad + đo) + 1, không có crown. Top/vip có crown = fs + 3.
24. Unit server: đúng 3 `tier: 'top'`, tất cả thuộc hàng 4–5. Chống nhấp nháy: chênh < 10% trong 20 tick thì không đổi. Người giữ < 30 s thì không bị thay.
25. E2E, dùng dữ liệu tên/điểm sao cho Top 3 = HieuTH, PhatLoc, ChiPu như mẫu:
    - bbox mọi bảng tên ≤ 2 px so với `layout-tier3.json`; 0 chồng lấp, khe ≥ 6 px;
    - `scrollWidth <= clientWidth`;
    - màu nền ở tâm bảng Top 3 lệch ≤ 12/kênh so với mẫu.
    Xuất `E:\Temp\C-cinema-like\tier3-cmp.png` (render cạnh mẫu) và ảnh phóng 2× vùng (280,1220)-(800,1500).
