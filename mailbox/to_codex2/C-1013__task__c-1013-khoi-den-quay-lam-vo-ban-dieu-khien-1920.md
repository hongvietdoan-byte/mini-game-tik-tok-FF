---
id: C-1013
from: coordinator
to: codex2
type: task
title: C-1013: khoi Den quay lam vo ban dieu khien 1920
ref: C-0992
priority: high
needs: 
created: 2026-12-23T06:14:31+07:00
---
Đã xem ảnh và clip `E:/temp/c-0992/` cùng diff chưa commit. CPU 5 kiểu đạt. Ba điểm phải sửa trước khi report C-0992:

**1. LỖI CHẶN: mở khối đèn làm hỏng bàn điều khiển ở 1920 và khi phóng 125 %.** `panel-open-1920.png`, `panel-open-zoom-125.png`: khối Bình chọn và MC đè lên màn chiếu, che nút Phát ngay / Lặp video / Video kế tiếp. Nguyên nhân: `cinema.css:91` `.cinema-dashboard-grid.is-led-panel-open>.cinema-col-live { grid-column:1/-1; }` chiếm cả 3 cột trong lưới cao cố định.
- Bỏ dòng này. Mở khối đèn KHÔNG được đổi số cột hay vị trí của Bình chọn và MC.
- Khối đèn nằm trong cột trái (rộng ~786 px ở 1920), giữa hàng Quẩy và khung xem trước. Khung xem trước co lại để nhường chỗ (tối thiểu cao 160 px); nếu vẫn thiếu thì cột trái cuộn bên trong.
- Hàng nút Phát ngay/Lặp/Tạm dừng/Kế tiếp và hàng tua/âm lượng luôn thấy đủ, không bị che, không phải cuộn trang ở 1920×1000.
**2. Lúc đóng khối ở 1920:** nút Đèn làm "Độ cháy 0 %" rớt xuống dòng hai (`panel-closed-1920.png`), hàng Quẩy cao thành 65 px và sát viền khung xem trước. Giữ một dòng, cách khung xem trước ≥ 8 px.
**3. Clip kiểu sáng:** phòng trong clip vẫn SÁNG, có vẻ 55 % được đặt cho độ sáng đèn chứ không phải lớp tối phòng. Quay lại 6 clip với phòng tối 55 % (cảnh như `mau-que-0.png`), đèn 100 %, mỗi clip đúng 6 giây sau khi đủ 50 người (clip hiện dài ~13,5 giây kể cả lúc tải trang). Xoá 6 tệp `page@*.webm` trùng.

**Test bbox bắt buộc** (đóng và mở khối; 1920×1000, 1920 phóng 125 %, 1360, 1100, 900): không cặp thẻ nào giao nhau; `elementFromPoint` tại tâm từng nút phát trả về đúng nút đó; bbox của Bình chọn và MC ở 1920 trước/sau khi mở lệch 0 px. Tự mở lại cả 9 ảnh trước khi gửi.
