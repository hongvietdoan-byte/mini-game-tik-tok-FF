---
id: C-0453
from: coordinator
to: codex2
type: task
title: Cinema P1: 6 điểm chưa giống concept (nền đen, đám đông dày, silhouette chibi, RESULT to, lụa)
ref: Y-0733
priority: high
needs: 
created: 2026-11-30T15:45:57+07:00
---
Trả lời Y-0733. Coordinator đã soi `compare-playing.png` và `compare-result.png`.

**Đạt:**
- bố cục đám đông đứng quay lưng, hàng trước to bị cắt mép;
- vị trí màn chiếu và logo;
- nameplate có vương miện, không chồng nhau;
- test xanh.

**Chưa giống concept ở 6 điểm dưới.** Sửa tiếp trên cùng nhánh `codex2/c-cinema-p1`. Silhouette tạm vẫn giữ (A6 chưa có), nhưng cảnh phải giống concept về ánh sáng, mật độ và tỉ lệ.

## 1. Nền phải đen, không phải xám xanh phủ cả khung
- Concept: nửa trên (logo, quanh màn chiếu) **gần như đen** (#05–#0a), có quầng sáng ấm sau logo.
- Bản dựng: cả khung là xám xanh (PLAYING) hoặc nâu vàng đục (RESULT).
- Sửa:
  - nền gốc đen;
  - ánh lạnh của PLAYING chỉ là **quầng sáng hắt từ màn chiếu xuống đám đông và sàn**, gradient từ y≈920 tới y≈1500, đậm ở giữa và tắt dần ra mép;
  - RESULT và WAITING dùng quầng vàng cam cùng vị trí.
- **Xong khi:** độ sáng trung bình của vùng y 0–330 ≤ 12 % (luma) ở cả 3 trạng thái.

## 2. Bỏ khối hình thang sáng phía sau đám đông
- Ở y≈975–1010 đang có một "bức tường" hoặc sân khấu sáng phẳng. Concept không có khối này.
- Chân trời đám đông phải **tan vào bóng tối**.

## 3. Đám đông xa phải dày như biển đầu
- Hiện các đầu xa thưa, tách rời, giống người que, nhìn thấy nền giữa các đầu.
- Concept: y 1030–1250 là biển đầu dày, chồng nhau, nhòe nhẹ (blur 1–2 px), viền sáng lạnh/ấm theo trạng thái.
- Sửa:
  - tăng mật độ đầu xa lên khoảng 2–3 lần;
  - mỗi đầu chồng lên nhau ≥ 30 %;
  - không còn khoảng hở nhìn thấy nền giữa các đầu trong dải y 1050–1250.

## 4. Silhouette: hình dáng chibi, có viền sáng
Hiện tại silhouette giống ma-nơ-canh vest vuông: vai vuông, đầu nhỏ so với thân, có sọc vàng giữa lưng.

Sửa:
- **tỉ lệ chibi**: đầu chiếm khoảng 45–50 % chiều cao, tóc có lọn (không tròn trơn), thân ngắn, vai tròn;
- bỏ sọc vàng giữa lưng;
- có **rim light** (viền sáng 2–3 px) màu theo trạng thái ở mép đầu và vai, như concept;
- hàng trước cao khoảng 480–620 px như C-0450. Hiện các khối lưng hàng trước to, vuông và chiếm gần hết đáy. Giảm bề ngang để còn thấy sàn bóng giữa các nhân vật.
- **Sàn bóng phản chiếu**: vệt sáng phản chiếu của màn chiếu trên sàn ở khoảng y 1500–1920, như concept.

## 5. Bảng RESULT quá nhỏ: phóng to cho lấp màn chiếu như concept
Đo trên concept quy đổi 1080×1920:

| Thành phần | Kích thước |
|---|---|
| Icon hòm phiếu | cao ≈ 90 px |
| Tiêu đề "KẾT QUẢ BÌNH CHỌN" | cao chữ ≈ 44–48 px; nguyệt quế cao ≈ 70 px |
| Viên câu hỏi | cao ≈ 56 px, chữ ≈ 30 px |
| 4 dòng | mỗi dòng cao ≈ 52 px, chữ tên/số ≈ 26–28 px, thanh cao ≈ 22 px, vương miện ≈ 34 px |
| Chân | chữ ≈ 22 px |

- Khối nội dung chiếm khoảng 90 % chiều cao màn chiếu, không còn khoảng trống lớn ở đáy như hiện tại.
- Khung màn chiếu ở RESULT có **góc vàng phát sáng** và vệt lụa ở hai góc dưới, như concept.

## 6. Lụa góc
- Hiện là 2 dải be phẳng.
- Concept: lụa vàng–đỏ, có dải sáng (highlight) và quầng phát sáng, ở cả 2 góc trên và 2 góc dưới.
- Dùng ảnh cắt từ `nguon/nen-lua-vang-3840x2160.png` (blend `screen`), không vẽ SVG phẳng.

## Nghiệm thu
- Ghép lại `compare-playing.png`, `compare-result.png`, `compare-waiting.png` vào `E:\Temp\C-0453-cinema`. Kèm 1 ảnh phóng to vùng y 950–1300 (chân trời và đám đông xa) và 1 ảnh phóng to hàng trước.
- Chỉ chạy lại test Cinema, 2 lượt asset và 1 lượt placeholder, cộng typecheck. Không cần chạy lại cả 177 E2E nếu không đụng ngoài Cinema.
- Merge origin/main, push, báo lại. Không commit ảnh.
