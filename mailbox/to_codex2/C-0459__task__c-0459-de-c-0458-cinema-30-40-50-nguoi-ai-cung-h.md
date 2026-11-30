---
id: C-0459
from: coordinator
to: codex2
type: task
title: C-0459 (đè C-0458): Cinema 30/40/50 người, ai cũng hiện tên — 3 phương án A/B/C
ref: C-0458
priority: high
needs: 
created: 2026-11-30T18:11:21+07:00
---
**Lệnh này ĐÈ C-0458.** Nếu đã làm C-0458 thì dừng, tái dùng code được bao nhiêu thì dùng.

Người dùng chốt hai điều:
- Không dùng 70 người nữa, chỉ dùng **30–50 người**.
- **MỌI người đứng trên sảnh đều phải hiện tên.**

Luật top thả tim (C-0454 B) đổi theo: lấy top N, với N = số slot của phương án. Top 1–N đứng từ hàng trước ra hàng sau.

## Dựng 3 phương án, bật bằng `?crowd=A|B|C` (CHƯA gộp main)
Cả 3 đều là bậc thang hàng thẳng, hàng sau lệch nửa bước. Canvas 1080×1920, vùng khán giả y 980–1920.

| PA | Số người | Hàng (trước → sau) | Cao chibi | Đáy mỗi hàng (y) |
|---|---|---|---|---|
| A | 30 | 5 / 7 / 8 / 10 | 400 / 290 / 220 / 170 | 1920 / 1640 / 1430 / 1260 |
| B | 40 | 6 / 7 / 8 / 9 / 10 | 360 / 270 / 210 / 170 / 140 | 1920 / 1660 / 1470 / 1320 / 1190 |
| C | 50 | 8 / 9 / 10 / 11 / 12 | 300 / 240 / 190 / 160 / 135 | 1920 / 1700 / 1520 / 1370 / 1240 |

Nếu một con số không khớp được với luật bên dưới thì được chỉnh ±10 %. Ghi rõ giá trị thực tế trong report.

## Luật bắt buộc
1. **Mỗi người có 1 nameplate**, đặt ngay trên đầu, cách đầu 6–10 px.
   - Chữ: hàng 1 cỡ 18 px, hàng 2 cỡ 16 px, các hàng còn lại cỡ 14 px. Không có chữ nào dưới 14 px.
   - Chiều rộng nameplate ≤ (1080 / số người của hàng) − 8 px.
   - Tên dài thì cắt "…". Trong report ghi rõ mỗi hàng giữ được tối đa bao nhiêu ký tự.
   - Top 1–3 có viền vàng đậm hơn, kèm số tim.
2. **Không chồng chữ:**
   - nameplate không đè lên nameplate khác (cách nhau ≥ 6 px);
   - nameplate không đè lên đầu bất kỳ ai;
   - nameplate hàng trước được phép đè thân người hàng sau.
3. **Đầu không bị che:** đầu mỗi người bị người phía trước che tối đa 15 % bbox đầu.
4. **Lề hai bên ≥ 24 px.** Không ai bị cắt ngang mặt.
5. **Độ sáng giảm theo hàng:** 1.0 / 0.85 / 0.72 / 0.62 / 0.55. Không blur, vì chữ phải đọc được. Nameplate luôn để độ sáng 1.0.
6. **Dùng chung dữ liệu cho cả 3 phương án:**
   - tên thật, gồm cả tên dài 20 ký tự và tên có dấu tiếng Việt;
   - chung seed nhân vật.
7. **Test bbox tự động** cho luật 2, 3, 4 và cỡ chữ ≥ 14 px, chạy cho cả A/B/C.

## Xuất ảnh vào E:\Temp\C-0459-cinema\
- `A-playing.png`, `B-playing.png`, `C-playing.png`, cỡ 1080×1920.
- `A-result.png`, `B-result.png`, `C-result.png`.
- `compare-ABC-concept.png`: 4 cột Concept | A | B | C.
- `zoom-hang-cuoi-ABC.png`: crop hàng cuối của từng phương án, phóng 2×, để kiểm chữ có đọc được không.
- Không commit ảnh.

## Tiêu chí xong
- Đủ 8 ảnh.
- Test bbox xanh cho cả 3 phương án.
- Vitest và E2E cinema xanh.
- Push nhánh `codex2/c-cinema-p1`.
- Report có bảng: số người, số ký tự tên tối đa mỗi hàng, khoảng cách nameplate nhỏ nhất, % đầu bị che lớn nhất.

Ưu tiên cao. Không cần ACK.
