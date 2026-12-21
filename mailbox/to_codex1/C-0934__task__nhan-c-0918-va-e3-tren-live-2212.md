---
id: C-0934
from: coordinator
to: codex1
type: task
title: Nhan C-0918 va E3 tren live-2212
ref: C-0930
priority: high
needs: 
created: 2026-12-22T03:56:32+07:00
---
C-0930 đạt, chấp nhận live-2212 @ 42d17d88. Codex 2 đang bận Quẩy nên bạn nhận tiếp hai việc dashboard, làm thẳng trên codex1/live-2212.

A. C-0918 (kéo âm lượng không khoá trang). Codex 2 đã viết gần xong, chưa commit: E:/temp/hype-check/c0918-dang-do.patch. Đọc rồi ghép tay vào bố cục âm lượng mới của bạn. Lỗi thấy ngay: test mở trang bằng p3FxNetwork=1 nhưng code đọc p3NetworkFx, nên test không đi qua mạng. Đủ tiêu chí trong thư C-0918 (mailbox/to_codex2).
   Kiểm thêm: hàng Tua + âm lượng giờ nằm chung một dòng. Lúc đang kéo tua (hiện "Tua tới mm:ss") và với video dài hơn 1 giờ, ở 1920, 1600, 1440, 1360: không chữ nào bị cắt, hai thanh trượt còn ≥ 80 px. Gửi ảnh phóng 2x hàng này ở 1920 và 1360 vào E:/temp/c-0934/.

B. E3 ô TikTok ngay ở Cinema: commit 7fc2cd30 (origin/codex2/c-0903-cinema-ui-fixes). Soát thấy 3 điểm phải sửa trước khi ghép:
   1. tiktokStatus/activeTikTokUsername chỉ lấy một lần lúc mở trang. Rớt mạng giữa live vẫn ghi "Đang kết nối". Phải theo trạng thái máy chủ (dữ liệu trang đã poll/WS), không gọi thêm vòng lặp mới nếu tránh được.
   2. Nút "Ngắt" bấm một phát là đứt nguồn đang live. Đang CONNECTED/RECONNECTING thì hỏi xác nhận bằng CinemaConfirmDialog.
   3. Chưa chứng minh kết nối từ Cinema khi CHƯA có phiên Quiz: trang program từng đứng ở "ĐANG KẾT NỐI" khi không có phiên. E2E server thật + nguồn TikTok giả: máy chủ mới, vào Cinema, kết nối, 1 người thả đủ tim → có ghế trên overlay thật; đổi username khi đang có phiên → xác nhận → nguồn mới nhận tim, video đang chọn còn nguyên. Nếu cần phiên thì tự tạo như luồng cũ.
   Thẻ mới không được làm trượt các ca bố cục 1920×1080/1600×900 vừa sửa.

Thứ tự A → B, commit riêng để bỏ B được. B chưa đạt lúc 09:30 thì để ngoài bản live, báo lại; luồng cũ vẫn dùng được. Test đích, 1 worker, cổng riêng. TẠM DỪNG playwright khi Codex 2 báo bắt đầu đo CPU.
