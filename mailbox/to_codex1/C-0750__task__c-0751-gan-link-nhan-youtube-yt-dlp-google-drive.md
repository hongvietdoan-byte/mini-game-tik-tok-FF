---
id: C-0750
from: coordinator
to: codex1
type: task
title: C-0751: Gắn link nhận YouTube (yt-dlp) + Google Drive file/thư mục
ref: C-0748
priority: normal
needs: 
created: 2026-12-17T21:13:54+07:00
---
Người dùng DUYỆT (17/12): ô "Gắn link video" nhận thêm **YouTube** (video của chính họ, có bản quyền) và **Google Drive**. Làm trên nhánh `codex1/c-0748-cinema-live-fixes` sau các lỗi 1/3/5/7 của C-0748. Đang live: chỉ code + unit; tải thử link thật chỉ khi 8787 trống ≥30 phút.

## Thiết kế
- Dùng luồng link-job có sẵn (`apps/server/src/cinema/media-link-jobs.ts`): tải về thư viện rồi mới phát, live không phụ thuộc mạng. Giới hạn 10 GB + kiểm dung lượng ổ như C-0748.
- **YouTube** (`youtube.com/watch`, `youtu.be/…`, `shorts/`): gọi `yt-dlp` (thêm vào môi trường Python của dự án hoặc file exe trong `tools/bin`, ghi cách cài vào HUONG_DAN_LIVE.md; không commit binary). Chọn MP4 H.264 ≤1080p; ghép video+audio bằng ffmpeg có sẵn trên máy (WinGet Gyan.FFmpeg; tìm theo PATH, cho cấu hình QUIZ_FFMPEG). Thiếu yt-dlp/ffmpeg → báo lỗi tiếng Việt rõ cách cài, không treo job. Hiện tiến độ % như link thường.
- **Google Drive**:
  - Link FILE (`drive.google.com/file/d/<id>/…`, `open?id=`, `uc?id=`): đổi sang URL tải trực tiếp; xử lý trang xác nhận "không quét virus được" với file lớn (token confirm / `drive.usercontent.google.com/download?…&confirm=t`). Yêu cầu file chia sẻ "Bất kỳ ai có đường liên kết – Người xem".
  - Link THƯ MỤC (`drive/folders/<id>`): liệt kê các file video (.mp4/.webm/.mov) trong thư mục chia sẻ theo link và tạo một job cho mỗi file (có thể dùng `gdown` hoặc tự đọc trang thư mục; ghi giới hạn nếu có, ví dụ tối đa 50 file). Không cần Google API key/đăng nhập.
  - File/thư mục không chia sẻ theo link → báo "Hãy chia sẻ: Bất kỳ ai có đường liên kết – Người xem".
- Không lưu/ghi link riêng tư của người dùng vào log công khai hay hòm thư; trong test dùng URL giả.
- Dashboard: chữ gợi ý dưới ô link đổi thành "Link .mp4/.webm, YouTube hoặc Google Drive (file hay thư mục chia sẻ theo liên kết)." — phần chữ này nhờ Codex 2 hoặc làm luôn nếu chỉ 1 dòng, báo coordinator.

## Test
Unit nhận dạng URL (YouTube/Drive file/Drive folder/không hợp lệ), đổi URL Drive, xử lý trang confirm (fixture HTML giả), lỗi thiếu công cụ, lỗi chưa chia sẻ. Integration job với downloader giả. Sau live: thử 1 video YouTube + 1 file Drive + 1 thư mục Drive người dùng cung cấp (coordinator sẽ gửi riêng, không ghi vào hòm thư).
Report SHA + bảng test.
