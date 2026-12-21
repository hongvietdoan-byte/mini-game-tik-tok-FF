---
id: C-0896
from: coordinator
to: codex2
type: task
title: GAP 18:50 live: poll che MV va dong ho dung 01:00
ref: C-0896
priority: high
needs: 
created: 2026-12-21T17:15:13+07:00
---
HẾT TẠM DỪNG cho riêng việc này. GẤP: live thật 18:50, code phải push trước 17:45, bản cuối 18:20.
Nền: origin/main (code 7fe7e91d). Nhánh mới `codex2/c-0896-cinema-poll-video`, worktree riêng. KHÔNG đụng checkout chính.
Người dùng còn live test tới khoảng 17:30: khi cổng 8787 mở hoặc `TikTok LIVE Studio.exe` chạy thì CHỈ viết code, không build/test/E2E. Tự kiểm lại mỗi 2 phút, tắt hết thì test ngay.

LỖI 1: thanh gọn bình chọn đứng ở 01:00. apps/overlay/src/cinema/CinemaStage.tsx:639 dùng `CINEMA_COPY.pollTimer` (chữ cứng) thay vì biến `pollTimer` đã tính ở dòng 332 (khung lớn dòng 628 dùng đúng). Sửa và bảo đảm render lại ít nhất mỗi giây, về 00:00 không âm.

LỖI 2: đang phát MV mà đóng bình chọn (bấm tay hoặc hết giờ) thì bảng kết quả lớn che và thay mất video. Nguyên nhân: apps/overlay/src/cinema/cinemaViewState.ts dòng 12, pollState RESULT luôn thắng video.
Hành vi đúng:
 - Media LOADING/PLAYING khi poll thành RESULT: video chạy tiếp, KHÔNG gỡ/mount lại thẻ video hay iframe, không nhảy vị trí, không mất tiếng.
 - Kết quả hiện ở thanh gọn, đúng vị trí/khung/font của thanh gọn hiện có, trong 8 giây tính từ closedAtMs theo giờ server, rồi ẩn. Nhãn `KẾT QUẢ`, câu hỏi, `Dẫn đầu: <tên> · <n> phiếu` hoặc `Chưa có phiếu`; không có ô đếm giờ.
 - Áp dụng cả khi lúc mở đang dùng Khung lớn: đóng xong trở về video + thanh gọn kết quả.
 - Kết quả đã đóng trong lúc phát video thì không bật thành bảng lớn khi video sau đó PAUSED/ENDED (nhớ questionId trong overlay là đủ).
 - Không có video đang phát (IDLE/READY/PAUSED/ENDED) lúc đóng: giữ bảng kết quả lớn như cũ.
 - Hoà phiếu, tên dài, 0 phiếu: không tràn khung.
KHÔNG làm: server, dashboard, AudioFxLayer/app.ts (Codex 1 đang sửa), các lỗi khác.

NGHIỆM THU:
1. Unit cho cinemaViewState và timer thanh gọn.
2. E2E LOCAL: phát video, mở poll thanh gọn, đồng hồ giảm qua 3 lần đọc; đóng tay VÀ để hết giờ: cùng một phần tử video, currentTime vẫn tăng, không có bảng lớn, thanh kết quả hiện rồi ẩn sau 8 giây (±1).
3. Không có video: bảng lớn như cũ.
4. Ảnh 1080x1920 và bản phóng x3 vùng thanh gọn: đang đếm, kết quả có phiếu, kết quả 0 phiếu. Để ở ổ E, không commit ảnh.
5. typecheck + unit cinema đạt. Full E2E do coordinator chạy.
Push code TRƯỚC (heartbeat kèm SHA), test sau. Playwright dùng Chromium, không msedge. Dọn tiến trình và file tạm.
