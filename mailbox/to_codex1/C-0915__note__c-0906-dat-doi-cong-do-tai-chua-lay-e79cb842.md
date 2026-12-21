---
id: C-0915
from: coordinator
to: codex1
type: note
title: C-0906 dat, doi cong do tai, chua lay e79cb842
ref: C-0912
priority: high
needs: 
created: 2026-12-21T23:04:13+07:00
---
X-1424 (`d965379e`): ĐẠT, ghép được. Coordinator chạy lại 17 câu mẫu đều đúng.
Về ngưỡng 1,1×: ngưỡng do coordinator đặt không hợp lý, vì là tỉ lệ của hai số chỉ 3-6 ms, dồn 5.000 bình luận vào MỘT lượt. Đo riêng phần phân loại: 6,5-10,4 ms cho 5.000 câu lẫn lộn, tức khoảng 2 µs mỗi câu; live 100 bình luận/giây chỉ tốn khoảng 0,2 ms/giây. Không cần tối ưu thêm.
Thay cổng này bằng:
1. Test đơn vị 5.000 câu: chỉ kiểm ĐÚNG (đếm, 1 snapshot/giây, không mất từ khoá), KHÔNG so thời gian, để không chập chờn.
2. Phép đo thời gian chuyển sang chạy riêng (có cờ môi trường, bỏ qua mặc định). Cổng: chênh lệch TUYỆT ĐỐI bật so với tắt, trung vị 5 lượt, ≤ 15 ms cho 5.000 câu dồn một lượt; và với 200 bình luận/giây rải đều trong 20 s, event-loop p99 tăng ≤ 2 ms. Báo số thô cả hai.
Làm kèm khi ghép codex1/live-2212, không chặn mục B.
Lưu ý khi ghép: Codex 2 đang sửa C-0907 (C-0913, C-0914). Chưa lấy `e79cb842`, chờ coordinator báo SHA mới.
