---
id: C-1074
from: coordinator
to: codex1
type: task
title: Bo sung nhat ky + vet sang mep toc (muc 9)
ref: C-1074
priority: normal
needs: 
created: 2026-12-24T07:57:46+07:00
---
C-1071 @ `ec4e40357`: đã đọc code, đạt. Thêm 2 điểm nhỏ trên cùng nhánh:
1. Thêm lý do `cooldown`: người gõ lại trong thời gian chờ hiện chỉ nằm trong `received`, sau live không phân biệt được. Giữ nguyên hành vi.
2. Test xác nhận dòng `[cinema-hype]` thật sự vào file `data/logs/run-*.log` qua `installRunLogging` (`console.info` có được bọc không), không bị bộ che mã làm hỏng JSON.

Rồi làm mục 9: **vệt sáng ở mép tóc chibi**, nhánh mới `codex1/c-1074-mep-toc` từ `0041ea41a`.
- Hiện tượng: trong rạp tối, viền tóc có đường mảnh sáng/tím dài theo hai bên đầu, rõ nhất ở hàng dưới cùng.
- Bước 1, KHÔNG sửa vội: tìm nguyên nhân bằng cách đo điểm ảnh ở mép: (a) ảnh gốc `*-back.png` có sẵn viền sáng/alpha lẫn nền; (b) bước vẽ/thu nhỏ vào canvas; (c) ảnh cắt sẵn khi nhún (`data-dance-clip`); (d) bóng sáng của que. So cùng nhân vật: đứng yên/nhún, có/không que. Chỉ đọc ảnh gốc, không sửa hay xoá file `*-back.png`.
- Bước 2: sửa tối thiểu đúng nguyên nhân ở bước vẽ. Không đổi vị trí, kích thước, màu tóc, da, ghế, que; không thêm việc mỗi khung hình (tính một lần rồi lưu lại).
- Đạt khi: độ sáng dải mép 2 px không vượt quá 1,15 lần phần tóc kề trong ở cả 4 ca, trừ phần que chiếu trực tiếp; mép không răng cưa; test khung hình đầu và que hiện có đạt.
- Ảnh: trước/sau phóng 4 lần, 6 kiểu tóc sáng và tối, để ở `E:/temp/c-1074`. Không commit ảnh, không đưa mẫu tên thật.

Bước 1 làm ngay bằng script không mở trình duyệt nếu được. Lượt trình duyệt: Codex 1 được dùng máy 08:20–09:00 nếu cổng C-0806 đạt, xong ghi heartbeat `C-1074-TURN-DONE`. Codex 2 dùng máy từ 09:00. Report nguyên nhân kèm số đo. Không gộp main.
