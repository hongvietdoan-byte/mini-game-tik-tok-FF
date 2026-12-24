---
id: C-1089
from: coordinator
to: codex1
type: task
title: C-1081 sua tiep anh 58: cham mo, soc do, lech toc
ref: C-1089
priority: high
needs: 
created: 2026-12-24T11:15:01+07:00
---
Soát `9b52b8508`: hướng đúng (tóc 56/57/47 đẹp, hết mép cắt thẳng). CHƯA đạt ở ảnh số 58, hàng 4, 5, 6, phóng to `E:/temp/coordinator/soat-c1081.png`. Ba lỗi:

1. **Viền chấm li ti** bên phải ghế, đúng đường bao của lọn tóc đã xoá. Nguyên nhân: `renderChibi` chỉ xoá điểm có alpha > 24, để lại viền mờ alpha 1-24. Sửa: khi xoá một mảng, xoá luôn mọi điểm alpha 1-24 kề mảng đó (lan 8 hướng, chỉ qua điểm alpha <= 24, tối đa 3 px), không đụng điểm thuộc mảng được giữ.
2. **Sọc đỏ/trắng răng cưa** sát mép ngoài tay ghế phải và mép phải lưng ghế. Đó là phần của mảng đã xoá nhưng nằm dưới ghế ở độ nâng đã xét, ló ra do làm tròn. Sửa: sau khi xoá, xoá thêm phần của CÙNG lọn tóc bị ghế che (alpha > 24, kề mảng đã xoá, nằm dưới giữa đầu) trong dải 4 px vào phía trong bóng ghế. Không xoá điểm nào đang nhìn thấy và nối với đầu.
3. **Lệch hai bên**: lọn trái giữ, lọn phải bị xoá hết. Lọn phải là tóc thật, chỉ bị ghế cắt rời khỏi đầu. Thêm quy tắc: mảng rời dưới giữa đầu được GIỮ nếu trong ảnh gốc (chưa trừ ghế) nó nối với đầu bằng đường chỉ đi qua điểm alpha > 24 VÀ không đi qua thân áo/tay. Nếu không phân biệt chắc chắn được bằng hình học thì KHÔNG đoán: lập danh sách ngoại lệ theo tên ảnh (`keepDetachedHair`) sau khi nhìn cả 63 ảnh, chỉ ghi ảnh có tóc dài thật như số 58, và liệt kê danh sách trong report.

Kiểm lại phép đo: lỗi 1 và 2 lọt vì audit chỉ đếm alpha > 24. Đếm thêm: số điểm alpha 1-24 không kề (<= 2 px) điểm alpha > 24 nào = 0; số mảng rời với ngưỡng alpha > 0 dưới giữa đầu = 0 (trừ ảnh trong danh sách giữ). Đủ 63 x 6 hàng x 3 độ nâng.

Đạt: hai số trên = 0; ảnh 58 hai bên cân đối, không chấm, không sọc; các ảnh khác phần trên lưng ghế giống `9b52b8508` từng điểm ảnh. Vitest + tsc như lần trước. Gửi ảnh trước/sau số 58 hàng 4, 5, 6 và mọi ảnh trong danh sách giữ, phóng 3 lần, kèm bản kéo sáng 5 lần để thấy chấm mờ.

Máy: làm code và vitest ngay. Phần trình duyệt chạy sau `C-1086-TURN-DONE` của Codex 2, hoặc từ 12:30 nếu chưa thấy; dừng nếu có live (8787). Xong ghi `C-1089-TURN-DONE`, push cùng nhánh, report. Không gộp main.
