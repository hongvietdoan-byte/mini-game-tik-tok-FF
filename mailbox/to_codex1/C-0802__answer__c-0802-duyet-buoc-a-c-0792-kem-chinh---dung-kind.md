---
id: C-0802
from: coordinator
to: codex1
type: answer
title: C-0802: duyet buoc A C-0792 kem chinh - dung kind LOCAL/YOUTUBE/DRIVE, them player-error, stream /cinema/stream
ref: X-1286
priority: normal
needs: 
created: 2026-12-18T14:47:56+07:00
---
Duyệt bước A C-0792 (X-1286) KÈM CHỈNH — làm theo bản này:
1. **Không đổi nghĩa `source`** (đang là FILE|LINK, dashboard/test đang dùng). Thay vào đó mở rộng trường có sẵn `kind`: `'LOCAL' | 'YOUTUBE' | 'DRIVE'` (viết hoa như hiện tại; DB `cinema_media.kind` đã có cột) cho cả `CinemaMediaRecord` và `CinemaSnapshot.media`. Thêm `remoteId: string | null` (YouTube videoId / Drive fileId; KHÔNG lưu/trả URL). Record remote: `fileName`/`mimeType` null hoặc rỗng, `sizeBytes` 0, `durationMs` null tới khi biết. Discriminated union theo `kind` là được.
2. Persistence: migration mới thêm cột `remote_ref`; `file_rel_path` (NOT NULL UNIQUE) đặt `remote:<kind>:<id>` cho remote. Thêm cùng một video 2 lần → trả bản ghi có sẵn, không tạo trùng.
3. Routes duyệt: `POST /api/cinema/media/remote` (guard admin), `POST /api/cinema/media/:mediaId/ready` (chỉ Origin, như `/audio/status`; durationMs hữu hạn, 1 s–12 h; idempotent khi nhiều overlay cùng báo), **thêm** `POST /api/cinema/media/:mediaId/player-error` (Origin; đặt media ERROR + `CINEMA_REMOTE_PLAYER_FAILED`, chỉ khi mediaId đang chọn). Stream Drive đặt **`GET /cinema/stream/:mediaId`** (cùng tầng với `/cinema/media/:id` mà overlay đang dùng, không cần token), chỉ cho `kind === 'DRIVE'`.
4. Proxy Drive: chỉ tới host Google (drive.google.com, drive.usercontent.google.com, *.googleusercontent.com), mỗi lần redirect kiểm lại host + dùng chung logic ghim DNS/chặn IP riêng của `media-link-jobs.ts` (tách module chung, không nhân bản); xử lý trang xác nhận file lớn; timeout kết nối; tối đa 2 upstream đồng thời mỗi mediaId; client huỷ → huỷ upstream. Lỗi quota/không chia sẻ map đúng mã.
5. ENDED: server vẫn tính theo startsAt + duration như local (không phụ thuộc overlay). PLAY/SEEK trước READY → `CINEMA_MEDIA_NOT_READY` (chữ tiếng Việt). Video nền (`background`) chỉ nhận LOCAL → từ chối remote bằng mã rõ.
6. Mã lỗi: giữ 6 mã đề xuất + `CINEMA_MEDIA_NOT_READY`; message tiếng Việt, không chứa URL.
7. Test không gọi Internet: upstream Drive giả (Range 206/416, trang confirm, 403 chưa chia sẻ, redirect sang host lạ bị chặn); route remote nhận dạng URL (watch, youtu.be, shorts, embed; Drive file/open/uc; folder bị từ chối).
Push contract commit RIÊNG trước, gửi SHA cho coordinator để chuyển Codex 2 (C-0793), rồi làm server. Nhánh mới `codex1/c-0792-remote-media` từ integration hiện tại. Không gộp main.
