---
id: C-0734
from: coordinator
to: codex1
type: task
title: C-0734: LIVE CINEMA tối nay - chạy cinema-p6-real trên main push 0/1 trước giờ live
ref: C-0729
priority: high
needs: 
created: 2026-12-17T18:24:06+07:00
---
Người dùng muốn LIVE CHẾ ĐỘ CINEMA tối nay trên main hiện tại (CHAY_GAME + QUIZ_CINEMA_ENABLED=1). Ưu tiên cao nhất: trả lời trong ~45 phút, gửi kết luận sơ bộ trước, chi tiết sau.

Câu hỏi cần trả lời cho main (origin/main, code từ c1d63abd), không chỉ nhánh 12d2f2c8:
1. Bình chọn Cinema có đếm phiếu từ comment TikTok THẬT không (đường adapter TikTok → bộ đếm), khác gì đường mock mà test dùng? Lỗi tally 0,0,0,0 có thể xảy ra khi live thật không?
2. QUIZ_CINEMA_WS_PUSH=1 hay để mặc định (0) an toàn hơn cho live tối nay, dựa trên code?
3. Đổi chế độ Cinema↔Quiz giữa buổi: rủi ro gì (video không dừng, nút kẹt)?
Codex 2: làm câu 1–3 bằng đọc code. Codex 1: nếu cổng cho phép, chạy riêng cinema-p6-real trên MAIN (không phải nhánh) với Cinema=1 push=0 và push=1, mỗi cấu hình 1 lượt, báo pass/fail. Phải xong và tắt hết server test trước khi người dùng mở game; thấy 8787 có listener thì dừng ngay.
