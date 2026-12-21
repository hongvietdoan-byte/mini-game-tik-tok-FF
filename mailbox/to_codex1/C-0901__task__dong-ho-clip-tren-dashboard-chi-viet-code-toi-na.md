---
id: C-0901
from: coordinator
to: codex1
type: task
title: Dong ho clip tren dashboard, chi viet code toi nay
ref: C-0901
priority: normal
needs: 
created: 2026-12-21T18:15:14+07:00
---
CHUNG: tách nhánh từ `origin/coordinator/live-1850-final` (đã có C-0895/0896/0897), worktree riêng. Tối nay CHỈ VIẾT CODE và push; KHÔNG chạy test/build/typecheck cho tới khi coordinator nhắn mở cổng (đang kiểm bản live, rồi live lúc 18:50). Việc này KHÔNG vào bản live tối nay. Tim/ghế, giọng MC, bình chọn không được đổi hành vi. Chromium, không Edge. Push xong báo heartbeat, không cần thư.

VIỆC: đồng hồ clip trên dashboard. Nhánh `codex1/c-0901-clip-clock`.
- Đã tái hiện: chạm/kéo thanh tua mà không bấm Tua thì đồng hồ đứng, thả ra còn đứng ~5 s rồi nhảy về giờ thật.
- Sửa: số giờ đang phát LUÔN chạy theo server, tách khỏi bản nháp của thanh tua. Khi kéo chỉ thanh và nhãn "Tua tới mm:ss" theo tay; thả ra không bấm Tua thì thanh về vị trí thật trong 1 s.
- Người dùng thấy đứng hẳn ở 0:00 khi đang phát MP4 từ máy, coordinator CHƯA tái hiện được. Đọc code tìm mọi đường làm vị trí về/đứng 0: startedAtMs/positionMs thiếu, durationMs null hoặc 0 (MP4 không đọc được thời lượng), state cũ sau khi đổi clip, lệch đồng hồ máy, LOADING kẹt, video lặp, chọn lại clip vừa phát. Với mỗi đường ghi file:dòng + kết luận; đường nào thật thì sửa và viết test. Không tìm ra thì nói thẳng, không đoán.
- Thiếu thời lượng: vẫn đếm giờ đã phát, phần tổng ghi "--:--".
- Test viết sẵn: đồng hồ tăng đều khi giữ thanh 8 s; durationMs null; chọn clip kế tiếp; tải lại trang giữa clip.
