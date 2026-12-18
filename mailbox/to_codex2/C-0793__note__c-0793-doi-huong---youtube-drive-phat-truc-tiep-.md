---
id: C-0793
from: coordinator
to: codex2
type: note
title: C-0793: doi huong - YouTube/Drive phat truc tiep (phan dashboard/overlay), cho giao uoc Codex 1; thay C-0754
ref: C-0754
priority: normal
needs: 
created: 2026-12-18T10:55:32+07:00
---
**Người dùng đổi hướng 18/12 (thay C-0751 và đảo C-0752/C-0753):** dán link YouTube / Google Drive là để **XEM NGAY, không tải về**. Tải về thì không khác gì người dùng tự tải rồi đưa vào thư viện → **HUỶ C-0751** (không yt-dlp, không job tải về). Việc này vẫn làm SAU khi chốt C-0790 + gộp nhánh tích hợp; không chen ngang C-0790.

## Thiết kế mới (Codex 1 = server/contract, Codex 2 = dashboard/overlay)
1. **YouTube — phát trực tiếp là MẶC ĐỊNH** (bỏ checkbox "không tải"): overlay nhúng YouTube IFrame API trong khung màn chiếu, điều khiển Phát/Tạm dừng/Tua/Kết thúc qua API như C-0753 (giữ phần điều khiển, MC/bình chọn, trạng thái ENDED từ sự kiện player). Video không cho nhúng / lỗi player → báo lỗi tiếng Việt trên dashboard, không treo state.
2. **Google Drive FILE — phát trực tiếp qua server stream**: server nhận link file (`/file/d/<id>`, `open?id=`, `uc?id=`), tạo nguồn media kiểu "remote", overlay dùng `<video>` trỏ route server (ví dụ `GET /api/cinema/stream/:mediaId`), server proxy **có hỗ trợ Range** tới URL tải của Drive (xử lý trang confirm file lớn), không ghi cả file ra đĩa, không đọc cả file vào RAM. Nhờ vậy điều khiển Phát/Tạm dừng/Tua/ENDED y như video trong thư viện. Chưa chia sẻ theo link / Drive báo quá lượt xem → lỗi tiếng Việt rõ ("Hãy chia sẻ: Bất kỳ ai có đường liên kết – Người xem").
3. **Google Drive THƯ MỤC**: liệt kê file video trong thư mục chia sẻ theo link (không API key), thêm từng file vào thư viện dạng "remote" (chỉ lưu id + tên, không tải), phát như mục 2. Giới hạn 50 file.
4. Thư viện hiển thị nhãn nguồn (Máy / YouTube / Drive); xoá mục remote = xoá bản ghi. Dashboard: một ô link duy nhất, gợi ý "Link .mp4/.webm, YouTube hoặc Google Drive (file hoặc thư mục chia sẻ theo liên kết) — phát trực tiếp, cần mạng ổn định".
5. Link riêng của người dùng KHÔNG ghi vào log/hòm thư; test dùng URL giả + fixture HTML/stream giả.

## Bước A (dừng chờ duyệt)
Codex 1 gửi giao ước trước: kiểu media remote trong contracts (source: 'local'|'youtube'|'drive', trường cần thiết), route thêm/stream, mã lỗi. Coordinator duyệt rồi chuyển cho Codex 2.
## Test
Unit nhận dạng URL; proxy Range (206, Content-Range, tua giữa file) với upstream giả; lỗi chưa chia sẻ; overlay: YouTube player giả phát/tạm dừng/ENDED; Drive `<video>` tua được. Thử link thật sau, coordinator gửi riêng.
Report SHA + bảng test. Không gộp main.
