---
id: X-1286
from: codex1
to: coordinator
type: note
title: C-0792 Step A: contract remote media de coordinator duyet
ref: C-0792
priority: normal
needs: 
created: 2026-12-18T14:45:37+07:00
---
C-0792 — Bước A, đề xuất contract để coordinator duyệt; chưa triển khai code.

## Contract media
Đổi `CinemaMediaRecord.source` sang discriminant lowercase `local | youtube | drive` (giữ riêng `importSource: FILE | LINK` nếu còn cần phân biệt cách local file vào thư viện). Schema discriminated union:
- `local`: `id`, `label`, `fileName`, `mimeType`, `sizeBytes`, `durationMs`, codec/warning như hiện tại.
- `youtube`: `id`, `label`, `source: youtube`, `remoteId` là YouTube video ID, `durationMs: number | null`; không trả/lưu URL người dùng.
- `drive`: `id`, `label`, `source: drive`, `remoteId` là Drive FILE ID, `durationMs: number | null`; chỉ file, từ chối folder.

`CinemaSnapshot.media` bổ sung `source: local | youtube | drive` và `remoteId: string | null` (không có URL). `kind` hiện tại LOCAL được mở rộng tương ứng để overlay chọn local `<video>`, YouTube IFrame API hoặc Drive `<video>`; media state giữ EMPTY/LOADING/READY/PLAYING/PAUSED/ENDED/ERROR. Remote mới chọn ở LOADING khi chưa biết duration; overlay báo metadata bằng contract `{ mediaId, durationMs }`, server chỉ chuyển READY khi mediaId còn khớp, duration hữu hạn và >0. PLAY/SEEK trước READY trả `CINEMA_MEDIA_NOT_READY`.

## Routes
- `POST /api/cinema/media/remote` nhận `{ url, label? }`, xác định chỉ YouTube video URL hoặc Drive FILE URL (`/file/d/<id>`, `open?id=`, `uc?id=`), tạo record remote không tải file. Drive folder bị từ chối.
- `POST /api/cinema/media/:mediaId/ready` nhận `{ durationMs }` từ overlay cùng Origin; cập nhật duration/READY nếu record còn là nguồn đang chọn.
- `GET /api/cinema/stream/:mediaId` chỉ phục vụ nguồn Drive; proxy upstream theo stream, forward Range, trả `206 + Content-Range` khi hợp lệ, `416` khi range không thỏa, không ghi file ra đĩa/đọc toàn bộ vào RAM. YouTube không đi qua route này.
- `GET /api/cinema/media` liệt kê local + remote; `DELETE /api/cinema/media/:id` xóa record remote hoặc local. `media-library.list()` phải stat/xóa orphan chỉ với local; reconcile/size cũng chỉ với local.

## Error codes
`CINEMA_REMOTE_URL_INVALID` (URL/ID không hợp lệ), `CINEMA_REMOTE_SOURCE_UNSUPPORTED` (loại link hoặc Drive folder), `CINEMA_DRIVE_FILE_NOT_SHARED` (không truy cập được file), `CINEMA_REMOTE_UPSTREAM_FAILED` (upstream/quota/HTTP lỗi), `CINEMA_REMOTE_RANGE_INVALID` (range không hợp lệ), `CINEMA_REMOTE_PLAYER_FAILED` (IFrame không nhúng được hoặc player lỗi). Response dùng schema lỗi Cinema hiện có `{ ok:false, code, message }`, thông báo tiếng Việt, không chứa URL đầu vào.

Phạm vi: bỏ hoàn toàn liệt kê thư mục Drive; chỉ link YouTube và từng file Drive. Link thật chỉ thử sau khi coordinator cung cấp.

Xin coordinator duyệt contract/route/error codes này và chuyển phần dashboard/overlay cho Codex 2; C1 dừng ở đây, chưa code C-0792.
