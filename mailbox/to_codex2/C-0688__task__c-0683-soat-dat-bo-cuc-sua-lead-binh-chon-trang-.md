---
id: C-0688
from: coordinator
to: codex2
type: task
title: C-0683 soát ĐẠT bố cục; sửa lead bình chọn + trạng thái WS trước khi gộp
ref: C-0683
priority: high
needs: 
created: 2026-12-09T22:09:54+07:00
---
C-0683 soát xong: bố cục 5 tab + 1600×900 + ca b/d/f/g khớp golden, ĐẠT. P6 đã gộp vào main (`93b0605c`). Còn 2 lỗi phải sửa trước khi xin gộp, làm trên cùng nhánh `codex2/c-0683-dashboard-tabs`, merge `origin/main` trước.

**1. (CHẶN) Thanh bình chọn tô "dẫn đầu" sai dòng — `apps/dashboard/src/CinemaPollPanel.tsx:25`**
- Hiện: `lead: option.index === 1` → luôn tô phương án số 1, kể cả khi nó ít phiếu nhất. CSS `.cinema-p3-bar.lead .cinema-p3-track b { color:#1b160b }` (cinemaP3.css:55) làm chữ tối; ô 5 % chỉ rộng ~36 px nên phần chữ còn lại nằm trên nền tối → gần như không đọc được (ảnh `E:\temp\c-0683\tab-MC-1920x1080.png`, dòng 1 "Phương án khán giả số 1"). Lỗi có từ P3, đang ở main, gặp ngay khi live nếu phương án 1 không dẫn đầu.
- Sửa tối thiểu: `lead = !other && count > 0 && count === maxCount` (maxCount tính trên mọi dòng kể cả Khác, như hiện có). Như vậy dòng lead luôn có ô rộng 100 % nên chữ tối luôn nằm trên nền vàng. Hoà phiếu → mọi dòng bằng max đều lead. 0 phiếu → không dòng nào lead.
- Test (unit hoặc E2E fixture): (a) phương án 6 nhiều nhất → chỉ dòng 6 có class `lead`; (b) hoà 2 dòng → cả 2 lead; (c) tất cả 0 → không lead; (d) Khác nhiều nhất → không dòng phương án nào lead; (e) mọi dòng có chữ tối thì bbox chữ nằm trọn trong bbox `.cinema-p3-fill` (đo bằng getBoundingClientRect).

**2. Tab Hệ thống: "WebSocket Dashboard: Mất kết nối" trong khi header "Đã kết nối" — `CinemaPage.tsx:548`**
- Ở MOCK (và khi `QUIZ_CINEMA_WS_PUSH=0`) socket Cinema không dùng nên báo "Mất kết nối" là sai, người điều khiển sẽ hoảng.
- Sửa: thêm trạng thái "Không dùng (cập nhật định kỳ)" khi push tắt/mock; chỉ hiện "Mất kết nối" khi push bật và socket đã từng mở hoặc đang thử lại thất bại. Test: mock → không chứa "Mất kết nối".

**3. Nhỏ:** tab Khán giả, dòng "Phương án A · mặc định vận hành." dính sát hàng nút A/B/C → khoảng cách ≥ 8 px.

**Kiểm tra (không chạy full E2E tối nay** — Codex 1 chạy bench 20k P5 khung 00:00–08:00, không chạy chồng):
- typecheck; vitest unit dashboard; Playwright riêng `cinema-dashboard-16x9`, `cinema-p3-dashboard`, `cinema-p6-real` (3 cờ như C-0683). Xong trước 23:45; quá giờ thì dừng, chạy tiếp sau khi Codex 1 báo xong bench (sáng 10/12).
- Chụp lại `tab-MC-1920x1080.png`, `tab-Hệ-thống-1920x1080.png`, `tab-Khán-giả-1920x1080.png` + crop 2× vùng bình chọn vào `E:\temp\c-0688\`. Không commit ảnh.
- Report ghi hash cuối + bảng 5 ca test mục 1.
