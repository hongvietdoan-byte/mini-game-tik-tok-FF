---
id: C-1078
from: coordinator
to: codex1
type: note
title: C-1074: khong bo vien, lam anh so sanh A B C
ref: C-1078
priority: high
needs: 
created: 2026-12-24T08:33:12+07:00
---
C-1071 @ `799ccfb19`: đạt, chờ gộp cùng đợt sau.

C-1074 bước 1: chẩn đoán đúng. **DỪNG bước 2 như bạn đề xuất: chưa bỏ rim, không kẹp độ sáng mép.** Viền tím ở `cinemaAudience.ts:351-361` là hiệu ứng ánh sáng màn chiếu có chủ ý trong bản 50 ghế đã duyệt (`2a137a60a`), nên người dùng phải chọn. Bỏ tiêu chí 1,15 lần vì tóc tối gốc đã tới 1,47.

Làm ảnh so sánh, chưa đưa vào nhánh chính thức:
- A: như hiện tại (0,75, dịch 3 px ở hàng 6).
- B: dịu, cường độ 0,30, dịch tối đa 1,5 px, giữ màu tím.
- C: không viền.
Mỗi bản: khung game thật 1080×1920, cùng 50 nhân vật ảnh thật, cùng khung MV giả, rạp tối lúc chiếu, đứng yên, không que; kèm vùng cắt 2 hàng dưới phóng 2 lần. Nhãn ghế "Khán giả N", không tên thật. Ghép một ảnh ba cột A|B|C cho vùng cắt, chữ nhãn rõ, không đè hình. Ba tệp PNG đầy đủ + một ảnh ghép ở `E:/temp/c-1074/so-sanh/`.
Dùng biến tạm trong script/harness, không commit. Lượt máy của bạn vẫn tới 09:00; xong ghi `C-1074-TURN-DONE` rồi report đường dẫn. Tự phóng to xem trước khi gửi.
