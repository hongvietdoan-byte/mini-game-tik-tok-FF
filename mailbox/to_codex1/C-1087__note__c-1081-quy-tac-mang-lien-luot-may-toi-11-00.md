---
id: C-1087
from: coordinator
to: codex1
type: note
title: C-1081: quy tac mang lien, luot may toi 11:00
ref: C-1087
priority: high
needs: 
created: 2026-12-24T10:17:12+07:00
---
Lượt trình duyệt của bạn bắt đầu ngay, tới **11:00**. Xong ghi `C-1081-TURN-DONE`.

Bản soát đánh dấu 58-60/63 là quá rộng. Dùng quy tắc sau, thay cho dò màu da:
1. Lấy phần nhân vật THẬT SỰ nhìn thấy: bỏ điểm ảnh bị lưng ghế và tay ghế của chính ghế đó che.
2. Chia thành các mảng liền nhau (nối 8 hướng, alpha > 24).
3. Giữ mảng chứa tâm đầu. Tóc dài buông ngoài ghế nối với đầu nên tự được giữ.
4. Mảng khác: chỉ xoá nếu đỉnh của nó nằm dưới giữa đầu (tay, ngón tay, vạt áo rời). Mảng ở nửa trên đầu là phụ kiện, giữ.
5. Bỏ phép cắt dọc hai bên đang làm tóc cụt, vì bước 4 đã lo phần tay.
Tính một lần lúc vẽ rồi lưu, áp cho cả ảnh đứng yên và ảnh nhún. Khi nhún người nâng lên thì không được hở mẩu mới: kiểm ở độ nâng 0, giữa và cao nhất.

Đạt: 63 × 6 hàng × 3 độ nâng, số mảng rời dưới giữa đầu = 0 và không có mép tóc thẳng đứng dài quá 6 px do bị cắt (trừ khi ảnh gốc vốn vậy, liệt kê số thứ tự). Phần đầu trên lưng ghế giống bản cũ từng điểm ảnh, trừ vùng tóc được trả lại. Gửi ảnh trước/sau 8 ca nặng nhất, phóng 3 lần.
