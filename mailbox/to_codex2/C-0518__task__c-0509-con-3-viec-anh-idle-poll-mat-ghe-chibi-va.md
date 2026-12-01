---
id: C-0518
from: coordinator
to: codex2
type: task
title: C-0509 còn 3 việc: ảnh IDLE/POLL mất ghế+chibi, vạch sàn 1714, chạy lại 6 test ngoài cinema
ref: C-0509
priority: high
needs: 
created: 2026-12-02T01:23:39+07:00
---
Cảm ơn Y-0818. Coordinator đã soi ảnh mới phóng to. **Đạt:** 50 bảng tên giờ hiện đủ tên, khớp mẫu (PhucLe, CuongDo, KhoaPro, LanAnh99, DatGG… không còn bị cắt); lụa A01 khớp mẫu. Còn 3 việc, chưa nghiệm thu. CHƯA bắt đầu C-0505.

## 1. Ảnh `cmp-idle.png` và `cmp-poll.png` (01:05–01:06) mất ghế, chibi và chữ trong màn
Hai ảnh này chỉ có bảng tên và vạch bậc. Không có ghế, không có chibi. IDLE còn mất cả "CHƯƠNG TRÌNH SẮP BẮT ĐẦU" và dòng phụ. Ảnh video/pollc/result vẫn đủ. Ảnh lượt trước (23:22) IDLE/POLL cũng đủ.
- Tìm xem là do chụp quá sớm hay là lỗi thật. Mở trang IDLE và POLL bằng Edge 1080×1920, chờ `document.fonts.ready`, chờ mọi `img.complete` / chibi canvas xong, chờ `document.getAnimations()` hết running, rồi chụp lại.
- Nếu chụp đúng cách mà vẫn mất → lỗi thật, sửa. SPEC mục 9: ghế/chibi/bảng tên không đổi ở mọi trạng thái.
- Thêm vào E2E: ở cả 5 trạng thái, đủ 50 `cinema-seat` / 50 chibi có `naturalWidth > 0` (hoặc canvas đã vẽ), `opacity` tính toán = 1. IDLE có `cinema-idle-title` hiển thị, bbox khớp JSON.
- Nếu đây là lỗi riêng của script chụp: sửa script, ghi đúng 1 dòng nguyên nhân vào report.

## 2. Vạch sáng sàn sai vị trí
SPEC mục 7: vạch sáng tại y 1714. Đo trên dải x 300–780:
- mẫu: hàng sáng nhất y = 1714, độ sáng trung bình 203;
- render: y = 1740, độ sáng 120.

Nguyên nhân: `.cinema-floor` (`cinema.css:84-102`, z-index 3) vẽ vạch bằng `::before`/`::after`, nhưng lớp `.cinema-audience` (z-index 4, bậc hàng 6) và `.cinema-floor-reflection` (z 5) nằm đè lên. Vạch thấy được ở 1740 là mép bậc khác.

Sửa: tách vạch ra 1 phần tử riêng `.cinema-floor-line`, `top:1712px; height:5px`, z-index 6 (trên audience + reflection, dưới silk z 7). Giữ đúng màu `::before`/`::after` hiện có. `.cinema-floor` chỉ còn nền.

Test E2E (đọc pixel ảnh chụp): hàng sáng nhất trong y 1690–1760, x 300–780 = 1714 ± 1, trung bình ≥ 180.

## 3. Test ngoài Cinema bị trượt
Unit 4 lỗi (timeout question-xlsx-import / MC Voice / worker), E2E 2 lỗi (C-0197 FPS p5 23,98, C-0386 ribbon diff 516). Diff C-0509 chỉ đụng file cinema, lượt trước 181/181, nên nhiều khả năng do máy tải nặng (Codex 1 đang làm C-0515).
- Chạy lại RIÊNG 6 test đó, mỗi lệnh 1 file, khi không có bench (kiểm `E:/temp/quiz-c05*` không có log mới ghi trong 2 phút, kiểm tiến trình node).
- Pass hết → ghi "flaky do tải" kèm lệnh.
- Vẫn lỗi → ghi chi tiết lỗi. Không sửa test ngoài Cinema; nếu C-0386 lỗi do đổi lụa/ảnh dùng chung thì báo.

## Sau khi xong
Chạy lại riêng E2E cinema (golden boxes + overlay), không cần full lại. Xuất lại 5 `cmp-*.png` + 4 zoom. Commit + push (không force, không gộp main). Report ≤ 1 trang. Không chạy test nặng khi Codex 1 đang bench.
