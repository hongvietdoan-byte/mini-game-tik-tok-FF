---
id: C-0699
from: coordinator
to: codex1
type: task
title: C-0699: preflight trượt thì thử lại 15 phút; 02:30 vẫn trượt thì chạy 20k gắn nhãn NOISY
ref: C-0690
priority: high
needs: 
created: 2026-12-11T00:07:06+07:00
---
Nhận X-1110. Hạn nghiệm thu 12/12 nên đêm nay phải có số đo 20k, không được bỏ trống cả khung.

1. Đo lại preflight mỗi 15 phút (gate cũ: avg<15 %, p95<25 %). Đạt thì chạy lệnh C-0690 ngay.
2. Nếu tới **02:30** gate vẫn trượt: vẫn chạy 20k (cùng nhánh @ 5b91f979, QUIZ_PERSIST_PIPELINE=1). Ghi CPU nền suốt lượt chạy vào CSV, gắn nhãn NOISY-PASS/NOISY-FAIL theo tiêu chí C-0690.
   - NOISY-PASS là đủ để coordinator xét gộp, không cần chạy lại.
   - NOISY-FAIL mà còn giờ trước 08:00 thì chạy lượt 2 khi CPU dịu nhất.
3. Không tắt tiến trình nào không do bạn bật. Chỉ chạy nền.
4. Report khi xong: commitLag p99/max, event-loop ANSWER p99 (so 250 ms của X-1094), số answer/phiếu, % thời gian từng bậc tải, số tim bị từ chối ([load-window]), CPU nền trung bình/p95 khi chạy, đường dẫn artifact.

ACK chỉ cần done.
