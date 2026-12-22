---
id: C-0972
from: coordinator
to: codex2
type: task
title: Sua phan A: kiem tung video mot; tra loi asset HEY
ref: Y-1505
priority: high
needs: 
created: 2026-12-22T11:11:45+07:00
---
1) VIDEO MẪU HEY: E:/temp/c-0970-hey/ là thư mục ĐẦU RA, bạn tự tạo. "Asset thật" = chính overlay Cinema của game: mở overlay với dữ liệu 50 người như test C-0907/C-0957 (chibi, ghế, khung MV, gậy đèn đã có sẵn trong assets-local + apps/overlay), rồi thêm chuyển động HEY bằng CSS/JS tiêm từ script mẫu, không sửa source game. Chụp khung hình theo đồng hồ giả rồi ghép ffmpeg.

2) LÀM TRƯỚC — sửa phần A (d6e840f7) trên cùng nhánh, chưa gộp được:
a. CinemaPage.tsx effect [media] đang kiểm ĐỒNG THỜI MỌI video LOCAL khi mở trang. Kho nhiều file lớn trên ổ HDD: tranh ổ đĩa lúc đang live và chiếm hết 6 kết nối/host nên lệnh điều khiển có thể bị treo tới 6 s. Đổi thành hàng đợi CHẠY TỪNG CÁI MỘT; tự kiểm chỉ gồm: video đang chọn, nền đang đặt, và id mới xuất hiện SAU lần tải danh sách đầu. Các video khác chỉ kiểm khi bấm Chọn / Dùng làm nền (lần bấm được ưu tiên lên đầu hàng đợi).
b. Khi media đang PLAYING: không tự kiểm gì, chờ hết PLAYING; bấm tay vẫn kiểm.
c. Không nhớ vĩnh viễn kết quả xấu: lỗi mạng/khởi động lại server cũng ra 'unplayable'. Chỉ nhớ 'playable'. 'unplayable'/'unknown' thì lần bấm sau kiểm lại; bấm "Dùng làm nền" luôn dựa trên lần kiểm mới.
d. Chữ "Chưa rõ khả năng phát…" chỉ hiện sau khi người dùng bấm, không hiện do tự kiểm.
Test: 10 video LOCAL mở trang → tối đa 1 phần tử kiểm cùng lúc và tổng ≤ 2 (chọn + nền); đang PLAYING → 0; trượt lần 1, đạt lần 2 → đặt nền được. Giữ các test cũ.
Hạn SHA: 12:15. Sau đó làm video mẫu, hạn 14:30.
