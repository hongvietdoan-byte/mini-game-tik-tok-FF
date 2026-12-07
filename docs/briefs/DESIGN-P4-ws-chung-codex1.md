# P4 — contract và thiết kế push Cinema trên `/ws`

Trạng thái: **bản đề xuất bước A, chờ coordinator duyệt trước khi code server/client**.
Ngày: 2026-12-07 · Task: C-0617 · Nhánh: `codex1/c-0617-p4-ws`.

## Mục tiêu và ranh giới

Giữ nguyên HTTP Cinema làm fallback và cho mock/E2E; thêm hai loại payload trên WebSocket `/ws` hiện có. Không mở socket thứ hai. Thay đổi P4 phải nằm sau `QUIZ_CINEMA_WS_PUSH` (mặc định `0` trong lần gộp đầu), để cờ `0` giữ nguyên hành vi hiện tại.

## Contract đề xuất

Hai loại mới vẫn dùng envelope `WsMessage` chuẩn (`v`, `seq`, `sessionId`, `stateVersion`, `serverTimeMs`, `payload`):

- `CINEMA_STATE` dùng `CinemaStatePushPayload`: `{ revision, serverTimeMs, state }`. `state` là toàn bộ phần dữ liệu công khai của `GET /api/cinema/state` sau khi đưa hai metadata `revision` và `serverTimeMs` ra ngoài. Giữ nguyên các trường `appMode`, `modeEpoch`, `modeSwitchDisabledReason`, `cinema`, `seatPace`, `mockLikes`; không đưa danh sách media/jobs quản trị hoặc dữ liệu admin vào đây. `revision` lấy cùng miền phiên bản với trường cùng tên trên HTTP để chuyển về polling không lệch phiên bản.
- `CINEMA_ADMIN` dùng `CinemaAdminPushPayload`: `{ revision, media, jobs, likes: { leaders, approximate } }`. `revision` thuộc miền admin riêng, tăng khi snapshot admin đổi; danh sách likes chỉ là số liệu tổng hợp đã có từ `/api/cinema/likes/top`, không gồm lượt vote thô hay provider user ID.
- Thêm schema Zod strict cho phần state công khai, hai payload và leader aggregate. Thêm test nhận payload hợp lệ, từ chối field thừa/định danh thô và xác nhận phần `state` không làm rơi field của HTTP public.

Hai `revision` được so sánh riêng theo loại payload. `CINEMA_STATE.revision` giữ tương thích với HTTP fallback và `expectedRevision` của các lệnh Cinema; `CINEMA_ADMIN.revision` không được dùng làm precondition của lệnh.

## Nơi gom revision và nhịp phát đề xuất

Đặt một publisher/coordinator chỉ sống trong app tại `apps/server/src/app.ts`, cạnh `pushCinemaSnapshots()`. Nó gom dirty flags và timer; không đặt timer trong React/client, không tạo socket mới, cũng không thay đổi logic revision/command của `CinemaRuntime`.

1. Route hoặc event Cinema đánh dấu phần public/admin tương ứng dirty. Flush trong tối đa 50 ms đọc snapshot mới nhất; các sự kiện trong cùng cửa sổ dùng chung một lần phát. Public revision lấy từ Cinema state/HTTP hiện hành; admin publisher giữ counter riêng, tăng một lần cho mỗi batch admin thực sự đổi.
2. Đổi media/mode/fx/poll/MC/audio/ghế phát state mới nhất trong cửa sổ 50 ms. Cập nhật do likes/đổi ghế được giới hạn tối đa 4 lần/s cho `CINEMA_STATE`; leaders trong `CINEMA_ADMIN` tối đa 1 lần/s. Thay đổi media/jobs admin không chờ nhịp likes.
3. Gửi `CINEMA_STATE` keepalive mỗi 5 giây khi không có thay đổi để client hiệu chỉnh clock. Không tăng revision chỉ vì keepalive.
4. Sau HELLO hợp lệ, gửi ngay snapshot đầy đủ theo role: overlay chỉ nhận `CINEMA_STATE`; admin đã xác thực nhận cả `CINEMA_STATE` và `CINEMA_ADMIN`. Không bao giờ gửi `CINEMA_ADMIN` tới overlay.
5. Client bỏ payload có revision cũ hơn revision gần nhất của chính loại payload đó; revision có thể nhảy do gộp, không đòi số liền kề. Nếu WS mất quá 2 giây, fallback tiếp tục gọi HTTP theo nhịp cũ; khi WS phục hồi, snapshot đầy đủ mới nhất thay state polling.

## Cờ và tính tương thích

`QUIZ_CINEMA_WS_PUSH=0` không phát hai loại mới. HTTP route và public response giữ nguyên, gồm revision hiện dùng cho command preconditions. `?mock=...` tiếp tục polling HTTP để test `page.route` không đổi hành vi. Thông điệp hiện có và envelope `seq` không đổi.

## Xin duyệt

Coordinator vui lòng duyệt contract, hai miền revision và vị trí publisher ở trên (hoặc gửi chỉnh sửa). Tôi sẽ dừng ở A và chưa code server/client trước khi nhận duyệt.
