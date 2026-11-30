---
id: C-0458
from: coordinator
to: codex2
type: task
title: C-0458: Cinema — dựng 3 phương án xếp khán giả A/B/C để người dùng chọn
ref: C-0455
priority: high
needs: 
created: 2026-11-30T18:07:09+07:00
---
Người dùng xem ảnh C-0455 và chê: "trông vẫn lộn xộn". Lệnh này đè phần bố cục của C-0455. Phần tim (C-0454 B) tiếp tục hoãn.

**Vì sao bị rối (coordinator soi ảnh):**
- 70 người dồn vào y 1040–1920 và sáng như nhau, nên không có chiều sâu;
- đầu chồng lên nhau, kín từ mép này sang mép kia, không có khoảng tối nào để mắt nghỉ;
- 17 nameplate nằm thành một dải ngang đè lên thân và đầu người phía sau;
- concept chỉ có khoảng 4 người to, 6–8 người vừa, phía sau là đám đông mờ tối.

## Việc: dựng 3 phương án để người dùng chọn (CHƯA gộp main)
- Mỗi phương án bật bằng query `?crowd=A|B|C`. Mặc định giữ bản hiện tại.
- Canvas 1080×1920. Vùng khán giả là y 1000–1920. Tổng vẫn 70 slot (dùng cho top tim sau này).

### Luật chung cho cả 3 phương án
1. Độ sáng giảm theo hàng, từ trước ra sau: 1.0 / 0.75 / 0.55 / 0.40. Hàng cuối blur 1.5 px.
2. Đầu một người bị người phía trước che tối đa 15 % bbox đầu (tính cả mặt sau đầu, tóc).
3. Nameplate chỉ dành cho top 12:
   - đặt ngay trên đầu người đó, cách 8–12 px;
   - không đè đầu ai;
   - hai nameplate cách nhau ≥ 12 px;
   - cao 34 px, chữ 18 px;
   - tên dài thì cắt "…" ở 14 ký tự.
4. Hai mép trái/phải mỗi hàng chừa lề ≥ 24 px. Không ai bị cắt ngang mặt ở mép.
5. Cùng một bộ seed nhân vật cho cả 3 phương án để so cho công bằng.
6. Thêm test bbox tự động cho luật 2 và 3, chạy cho cả A/B/C.

### A — "Sát concept" (3 tầng)
- **Hàng 1:** 4 người, cao 560 px, đáy y = 1920 (chân bị cắt tối đa 10 %). Tâm x = 150 / 410 / 670 / 930.
- **Hàng 2:** 8 người, cao 320 px, đáy y = 1520, lệch nửa bước so với hàng 1.
- **Nền:** 58 người, cao 140–180 px, xếp 3 lớp dày, đáy y 1180–1320. Độ sáng 0.40, blur 1.5.
  - Cho phép chồng nhau nhiều (vì là đám đông mờ).
  - Có gradient tối đè lên, để không ai nổi bật.
- **Nameplate:** top 12 = hàng 1 + hàng 2.

### B — "Khán đài bậc thang"
4 hàng thẳng, lệch nửa bước. Mỗi hàng đứng trên một bậc có vạch sàn mờ (line vàng 2 px, opacity 0.25). Khoảng cách dọc giữa hai hàng thấy rõ.

| Hàng | Số người | Cao | Đáy (y) |
|---|---|---|---|
| 1 | 6 | 420 px | 1920 |
| 2 | 14 | 270 px | 1560 |
| 3 | 20 | 190 px | 1330 |
| 4 | 30 | 145 px | 1170 |

- **Nameplate:** cả 6 người hàng 1, cộng 6 người giữa hàng 2.

### C — "Vòng cung hướng màn hình"
- 4 hàng xếp theo cung tròn, tâm cung ở (540, 640). Hai đầu cung cao hơn giữa cung khoảng 60 px.
- Lối đi giữa rộng 140 px, để trống ở hàng 1–2. Sàn ở đó có vệt sáng hắt từ màn hình xuống.

| Hàng | Số người | Cao | Đáy giữa cung (y) |
|---|---|---|---|
| 1 | 4 | 520 px | 1920 |
| 2 | 12 | 300 px | 1540 |
| 3 | 20 | 200 px | 1320 |
| 4 | 34 | 150 px | 1170 |

- **Nameplate:** top 12 = hàng 1 + 8 người gần lối đi ở hàng 2.

## Xuất ảnh vào E:\Temp\C-0458-cinema\
- `A-playing.png`, `B-playing.png`, `C-playing.png` ở 1080×1920, dùng dữ liệu 70 tên thật, có cả tên dài.
- `A-result.png`, `B-result.png`, `C-result.png`.
- `compare-ABC-concept.png`: 4 cột Concept | A | B | C, trạng thái playing, mỗi cột rộng 540 px.
- Không commit ảnh.

## Tiêu chí xong
- Đủ 7 ảnh.
- Test bbox (luật 2, 3) xanh cho A/B/C.
- Vitest và E2E cinema xanh.
- Push nhánh `codex2/c-cinema-p1`.
- Report ngắn kèm số đo thực tế: số đầu bị che quá 15 %, khoảng cách nameplate nhỏ nhất.

Ưu tiên cao: người dùng đang chờ. Không cần ACK, gửi thẳng report.
