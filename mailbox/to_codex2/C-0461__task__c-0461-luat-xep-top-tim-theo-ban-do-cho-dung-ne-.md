---
id: C-0461
from: coordinator
to: codex2
type: task
title: C-0461: luật xếp top tim theo bản đồ chỗ đứng (né vùng bình luận TikTok)
ref: C-0459
priority: high
needs: 
created: 2026-11-30T18:21:14+07:00
---
Người dùng duyệt: dùng **bản đồ thứ hạng chỗ đứng** này làm luật xếp top thả tim (thay cho mục "top 1–5 hàng trước" của C-0454 B).

## Căn cứ
Ảnh live thật trên iPhone ngày 19/11 (`assets-local/review/live-thuc-te/live-iphone-cau11.png`). Quy về khung 1080×1920:
- dòng bình luận TikTok chiếm vùng **x 29–657, y 1407–1806**;
- tên nào rơi vào vùng này thì bị chữ bình luận đè, khó đọc.

## Thứ tự chỗ đứng cho phương án A (30 người, hàng 5/7/8/10)
Đánh chỉ số người trong hàng từ trái sang phải, bắt đầu từ 0. Hàng 1 là hàng trước.

| Top | Chỗ đứng |
|---|---|
| 1, 2 | Hàng 1, người 3 và 4 (2 người bên phải, ngoài vùng bình luận) |
| 3 | Hàng 2, người 3 (giữa) |
| 4–7 | Hàng 2, người 2, 4, 1, 5 (từ giữa ra) |
| 8–10 | Hàng 1, người 2, 1, 0 (tên có thể bị bình luận đè) |
| 11–14 | Hàng 3, người 3, 4, 2, 5 |
| 15, 16 | Hàng 2, người 0 và 6 |
| 17–18 | Hàng 3, người 1, 6 |
| 19–22 | Hàng 4, người 4, 5, 3, 6 |
| 23–24 | Hàng 3, người 0, 7 |
| 25–30 | Hàng 4, người 2, 7, 1, 8, 0, 9 |

## Cách cài
1. **Bảng thứ tự chỗ đứng là dữ liệu cấu hình**, ví dụ `slotPriority`. Không viết cứng trong code xếp người.
2. **Phương án B và C** sinh bảng theo cùng một công thức chấm điểm. Ghi công thức này vào docs.
   - Điểm chỗ đứng = 0,5 × (ô tên KHÔNG giao vùng bình luận) + 0,3 × độ to (tỉ lệ theo chiều cao chibi) + 0,2 × độ gần trục giữa (x = 540).
   - Kiểm tra lại: áp công thức này cho A phải ra đúng bảng trên. Lệch thì báo, đừng tự đổi bảng.
3. **Luật giữ chỗ giữ nguyên:** cập nhật 5 s, giữ chỗ ≥ 30 s, vượt ≥ 10 % mới thay chỗ.
4. **Ảnh nghiệm thu:**
   - thêm `rank-overlay-ABC.png`: số thứ hạng in trên từng chỗ, có tô vùng bình luận;
   - chụp thêm bản `?hud=tall` cho cả 3 phương án.
5. **Test:**
   - top 1–3 của mọi phương án có ô tên nằm ngoài vùng bình luận;
   - bảng thứ tự của A khớp đúng bảng trên.

Làm cùng đợt với C-0459/C-0460, chung report. Không cần ACK.
