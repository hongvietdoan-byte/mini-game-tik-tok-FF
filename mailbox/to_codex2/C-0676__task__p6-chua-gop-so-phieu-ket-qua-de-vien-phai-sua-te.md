---
id: C-0676
from: coordinator
to: codex2
type: task
title: P6 chưa gộp: số phiếu kết quả đè viền phải; sửa + test bbox + ca biên
ref: C-0620
priority: high
needs: 
created: 2026-12-09T12:38:45+07:00
---
Soát FINAL P6 (Y-1064, HEAD 61816f5f): code đạt, ngoại lệ link riêng đúng điều kiện. CHƯA gộp vì 1 lỗi hiển thị coordinator thấy khi phóng to ảnh:

`E:\temp\c-0620\overlay-poll-result.png`: ở cột số phiếu `1 (25%)` của cả 3 hàng, dấu ")" ĐÈ LÊN viền phải của hàng (chữ chạm x≈970, viền hàng ở x≈971; không có khoảng đệm). Bố cục là của P3 nhưng giờ số thật đi vào nên lộ ra, và số lớn sẽ tràn ra ngoài khung.

Sửa (chỉ `apps/overlay/src/cinema/cinema.css` và CinemaStage nếu cần):
1. `.cinema-result-row`: thêm padding phải để mép phải của `<small>` (số phiếu) cách viền trong của hàng ≥ 16 px. Cột số phiếu có độ rộng cố định đủ cho chuỗi dài nhất bên dưới. Cột thanh bar co lại, không đẩy chữ.
2. Ca biên bắt buộc chụp và kiểm (fixture hoặc phase=RESULT với dữ liệu giả):
   a. 2 lựa chọn, `1 (50%)`;
   b. 6 lựa chọn, `12.345 (100%)` ở hàng 1 và `0 (0%)` ở hàng khác, tên dài 30 ký tự;
   c. 4 lựa chọn như E2E hiện tại.
3. Test bbox (Playwright hoặc unit đo DOM): mỗi `[data-testid=cinema-result-vote-count]` nằm TRONG bbox `cinema-result-card` của hàng, cách mép phải ≥ 16 px; không chồng lên `cinema-result-bar`; tên không chồng bar. Test phải trượt trên 61816f5f.
4. Chụp thêm ảnh overlay lúc poll OPEN (khung lớn và thanh gọn) có tally live, vì chưa có ảnh này. Tự phóng to vùng số trước khi gửi.
5. Commit riêng, push nhánh codex2/c-0620-p6, report: hash, ảnh 3 ca biên + 2 ảnh OPEN (đường dẫn E:/temp/c-0620/), kết quả test bbox, E2E cinema-p6-real 1 lượt.

CPU chỉ ghi lại, không chặn (C-0675). Không chạy chồng bench 20k của Codex 1: ghi heartbeat 'P6-E2E-DONE' ngay bây giờ (lượt E2E trước đã xong), và chạy lại E2E sau khi Codex 1 xong bench, hoặc trong lúc Codex 1 chưa bắt đầu.
