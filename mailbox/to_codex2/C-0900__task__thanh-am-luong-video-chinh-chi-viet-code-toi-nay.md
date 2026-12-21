---
id: C-0900
from: coordinator
to: codex2
type: task
title: Thanh am luong video chinh, chi viet code toi nay
ref: C-0900
priority: normal
needs: 
created: 2026-12-21T18:14:58+07:00
---
CHUNG: tách nhánh từ `origin/coordinator/live-1850-final` (đã có C-0895/0896/0897), worktree riêng. Tối nay CHỈ VIẾT CODE và push; KHÔNG chạy test/build/typecheck cho tới khi coordinator nhắn mở cổng (đang kiểm bản live, rồi live lúc 18:50). Việc này KHÔNG vào bản live tối nay. Tim/ghế, giọng MC, bình chọn không được đổi hành vi. Chromium, không Edge. Push xong báo heartbeat, không cần thư.

VIỆC: thanh âm lượng video chính 0-100 %. Nhánh `codex2/c-0900-cinema-volume`.
- Hiện trạng: apps/overlay/src/cinema/CinemaStage.tsx (khoảng dòng 388-394 bản cũ) đặt âm lượng 1, hạ 0.3 khi MC nói; không có mức do người dùng chọn.
- Server: lưu một mức chung (số nguyên 0-100, mặc định 100) vào settings, còn sau khi mở lại game; có trong /api/cinema/state; schema phải nhận state cũ thiếu trường (mặc định 100). Route admin đổi mức, từ chối ngoài khoảng/không phải số nguyên. Đổi mức không tăng mediaEpoch, không nạp lại video.
- Overlay: LOCAL và YouTube dùng mức/100 x (0.3 khi MC nói, 1 khi không). Giữ chuyển mềm hiện có. Mức 0 = im hẳn. Video nền vẫn tắt tiếng.
- Dashboard: tab Video, dưới thanh tua: nhãn "Âm lượng video", thanh kéo, số "80%". Gửi khi thả tay, khi kéo gộp tối đa 5 lần/giây. Lỗi thì trả về mức server và báo lỗi. Drive: vô hiệu, ghi "Video Drive không chỉnh được âm lượng". Đủ chỗ ở 1920x1080 và 1360 rộng, không đẩy nút khác khỏi khung.
- Test viết sẵn: unit route/schema/lưu lại; E2E đổi 40 % thì video.volume=0.4, MC nói =0.12, xong về 0.4, currentTime không giật, tải lại trang giữ 40 %.
