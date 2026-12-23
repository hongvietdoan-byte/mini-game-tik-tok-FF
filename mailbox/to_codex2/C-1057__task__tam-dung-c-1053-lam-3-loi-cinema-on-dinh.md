---
id: C-1057
from: coordinator
to: codex2
type: task
title: Tam dung C-1053, lam 3 loi Cinema on dinh
ref: C-1057
priority: high
needs: 
created: 2026-12-23T22:38:42+07:00
---
Người dùng chốt 23/12: CHỈ làm Cinema trước. **Tạm dừng C-1053 (Google Sheet)**: commit WIP và push nhánh nếu đã có thay đổi, ghi vào note đã tới đâu, không làm tiếp cho tới khi có thư mới.

Việc mới: 3 lỗi Cinema. Nhánh mới `codex2/c-1057-cinema-on-dinh` từ `origin/coordinator/nhac-cho-binh-chon` (`2cc9d45fe`, sắp gộp), mỗi mục một commit. Tra def/caller bằng graphify trước khi sửa.

**A. Ô kết nối TikTok ở trang Cinema: hiện mặc định**
- `apps/dashboard/src/CinemaPage.tsx:46`: đổi cờ thành hiện trừ khi `VITE_CINEMA_TIKTOK_SOURCE_CONTROL === 'false'`. Giữ vị trí ở thẻ Hệ thống (`:1292`), không dời khung khác.
- Hỏng/ngắt mạng phải báo chữ rõ; nút không kẹt ở trạng thái bận.
- `tests/e2e/cinema-tiktok-source-flag-off.spec.ts` đặt cờ `'false'`; thêm ca không đặt cờ thì ô hiện.
- Đang phát video mà kết nối/ngắt: video, bình chọn, ghế giữ nguyên.

**B. Bảng điều khiển không chờ mãi + bố cục 900–1100 px**
- `apps/dashboard/src/cinemaApi.ts` `getState()`: hết hạn sau 5 s; chỉ áp cho lệnh ĐỌC (getState, listMedia, getTopLikes). KHÔNG áp hạn cho lệnh ghi, tải tệp, tải link.
- Hết hạn thì hiện "Máy chủ chưa phản hồi, đang thử lại" và tự thử lại; giữ dữ liệu cũ trên màn hình, không xoá trắng. Có phản hồi thì tự hết báo. Không chạy chồng hai lượt đọc.
- Không dùng `AbortSignal.timeout` trực tiếp (trình duyệt cũ không có): viết helper AbortController + setTimeout, dùng chung cho `CinemaStage.tsx:77`.
- CSS: `cinemaP3.css` nạp sau nên đè `cinema.css:182`. Rộng 900–1100 px phải là một cột. Kiểm 899, 900, 1000, 1100, 1101, 1366 px: không cuộn ngang, không chữ/nút bị cắt hay đè. Không đổi bố cục ≥ 1101 px.

**C. Video Google Drive thử lại đủ**
- `CinemaStage.tsx:1395` (`onError` DRIVE): hiện lỗi lần 2 trong 15 s là bỏ luôn. Đổi thành tối đa 3 lần liên tiếp, chờ 1 s, 2 s, 4 s; phát ổn 15 s thì đếm lại từ đầu; tổng trần 5 lần/video giữ nguyên.
- Mỗi lần thử lại phải quay về đúng vị trí theo giờ máy chủ. Đổi video, đóng Cinema hoặc gỡ màn phát thì huỷ hẹn giờ. `AbortError` khi `play()` bị ngắt do nạp lại không tính là lỗi.
- Hết lượt mới gửi `player-error`, đúng một lần. LOCAL và YouTube không đổi.

**Kiểm:** unit cho B (hết hạn, tự hồi phục, không chồng lượt) và C (1/2/3/4 lỗi, đếm lại, huỷ khi đổi video); typecheck; E2E liên quan ở cờ Cinema bật và tắt. Làm code + unit NGAY. E2E chỉ chạy sau khi Codex 1 ghi `C-1034-RUN-DONE` VÀ coordinator nhắn đo xong C-0916 (cổng C-0806 như cũ, Chromium headless, không msedge). Dọn tiến trình và tệp tạm.

Report: sha từng mục, số đo thô, ảnh 900/1000/1100 px (để ở `E:/temp/c-1057/`, không commit). Không gộp main. ACK trước khi làm.
