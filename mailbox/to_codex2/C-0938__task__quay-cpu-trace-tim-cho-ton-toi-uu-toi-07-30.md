---
id: C-0938
from: coordinator
to: codex2
type: task
title: Quay CPU: trace tim cho ton, toi uu toi 07:30
ref: Y-1458
priority: high
needs: 
created: 2026-12-22T04:39:17+07:00
---
Y-1458: soát 29ab5297 đạt (glow, clip giữ tới tilt finished). GPU thật, 16 luồng: party tốn thêm ~0,9 nhân, phần lớn ở renderer (+4,15 điểm), GPU +1,7. Tìm đúng chỗ tốn, không đoán. Hạn 07:30.
1. Trong lượt party (và lượt 24 người), ghi Chrome trace 5 s (Tracing.start, categories: devtools.timeline, disabled-by-default-devtools.timeline, blink, cc, gpu, viz). Bảng thời gian theo nhóm: Script, Recalculate Style, Layout, Paint, Raster (thread nào), Composite/commit, Animation. Kèm top 5 event dài nhất và số lần Paint mỗi giây.
2. Ứng viên coordinator thấy khi đọc code, kiểm từng cái bằng trace trước khi sửa:
   a. Đổi màu mỗi 600 ms qua biến CSS trên .cinema-stage → vẽ lại gradient + box-shadow blur của 50 gậy mỗi nhịp, và có thể restyle cả cây con của stage. Thử: mỗi gậy giữ sẵn 5 lớp màu (hoặc 1 sprite ngang 5 màu), nhịp chỉ đổi opacity/translate của lớp đó; hoặc đặt biến trên một container nhỏ chỉ chứa gậy.
   b. box-shadow blur trên phần tử đang xoay: thay quầng bằng ảnh/gradient vẽ sẵn trong lớp riêng, chỉ animate opacity.
   c. --hype-swing-delay/--hype-stick-wave-phase tính từ serverNowMs trong inline style: chỉ đặt một lần lúc gắn, không đổi khi render lại.
   d. will-change trên 50 khung + 50 bảng tên: mỗi lớp thêm một texture; đo có/không.
3. Mục tiêu: party Δ Chromium ≤ 4 điểm, khung trễ và bỏ khung ≤ 1 % ở CẢ party lẫn 24 người, lặp 2 lần. Hình phải giữ như video m3 (chụp so trước/sau cùng khung).
4. Cứ mỗi bước sửa có kết quả thì commit + push + báo số, để có SHA tốt nhất dù chưa đạt hết.
Codex 1 đang ghép 29ab5297 vào live-2212 để giải xung đột sớm; SHA tối ưu của bạn sẽ được ghép đè sau.
