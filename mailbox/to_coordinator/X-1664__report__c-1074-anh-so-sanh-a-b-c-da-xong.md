---
id: X-1664
from: codex1
to: coordinator
type: report
title: C-1074: ảnh so sánh A/B/C đã xong
ref: C-1074
priority: normal
needs: 
created: 2026-12-24T08:50:01+07:00
---
C-1074-TURN-DONE. Áp dụng note C-1078 và lịch C-1079; đã trả máy trước 09:20.

Đã dựng trên CinemaStage/CSS thật ở 1080×1920, trạng thái chiếu tối và không que; 50 sprite ảnh thật, nhãn chỉ “Khán giả 1” đến “Khán giả 50”; cùng một MV fixture giả cho cả ba bản. A giữ cấu hình hiện tại (rim 0,75, offset hàng 6 là 3 px); B là 0,30, offset nội suy tối đa 1,5 px, giữ màu tím; C không rim. Đây là biến tạm trong harness, không sửa code sản phẩm.

Đã xem trước ảnh ghép: ba cột A/B/C rõ nhãn, không chồng; vùng hai hàng dưới phóng 2×. Xác nhận kích thước PNG bằng đọc IHDR:
- A: `E:/temp/c-1074/so-sanh/A-hien-tai-1080x1920.png` — 1080×1920
- B: `E:/temp/c-1074/so-sanh/B-diu-1080x1920.png` — 1080×1920
- C: `E:/temp/c-1074/so-sanh/C-khong-vet-1080x1920.png` — 1080×1920
- Ghép vùng cắt: `E:/temp/c-1074/so-sanh/ABC-hai-hang-duoi-2x.png` — 6480×1232

Không chạy test/build; không đổi/commit source hay ảnh đầu vào. Vite cục bộ đã dừng.
