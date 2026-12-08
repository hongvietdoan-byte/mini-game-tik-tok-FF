# P4 — contract và thiết kế push Cinema trên `/ws`

Trạng thái: **bước A đã duyệt (C-0619); bổ sung LOAD_BOARD theo C-0621**.
Ngày: 2026-12-07 · Task: C-0617 · Nhánh: `codex1/c-0617-p4-ws`.

## Mục tiêu và ranh giới

Giữ nguyên HTTP Cinema làm fallback và cho mock/E2E; thêm payload trên WebSocket `/ws` hiện có. Không mở socket thứ hai. `CINEMA_STATE`/`CINEMA_ADMIN` nằm sau `QUIZ_CINEMA_WS_PUSH` (mặc định `0` trong lần gộp đầu). `LOAD_BOARD` luôn gửi cho admin đã xác thực, không phụ thuộc cờ vì chỉ chứa số liệu vận hành.

## Contract

Hai loại mới vẫn dùng envelope `WsMessage` chuẩn (`v`, `seq`, `sessionId`, `stateVersion`, `serverTimeMs`, `payload`):

- `CINEMA_STATE` dùng `CinemaStatePushPayload`: `{ revision, serverTimeMs, state }`. `state` là toàn bộ phần dữ liệu công khai của `GET /api/cinema/state` sau khi đưa hai metadata `revision` và `serverTimeMs` ra ngoài. Giữ nguyên các trường `appMode`, `modeEpoch`, `modeSwitchDisabledReason`, `cinema`, `seatPace`, `mockLikes`; không đưa danh sách media/jobs quản trị hoặc dữ liệu admin vào đây. `revision` lấy cùng miền phiên bản với trường cùng tên trên HTTP để chuyển về polling không lệch phiên bản.
- `CINEMA_ADMIN` dùng `CinemaAdminPushPayload`: `{ revision, media, jobs, likes: { leaders, approximate } }`. `revision` thuộc miền admin riêng, tăng khi snapshot admin đổi; danh sách likes chỉ là số liệu tổng hợp đã có từ `/api/cinema/likes/top`, không gồm lượt vote thô hay provider user ID.
- `LOAD_BOARD` dùng `LoadBoardSnapshot`: `viewers`, `commentsPerSec`, `likesPerSec`, `eventLoopP99Ms` (cửa sổ gần 30 giây), `commentQueueLagMs`, `rssMb`, `level`, `forcedLevel`, `history`. History lấy một điểm mỗi 5 giây, xóa điểm cũ hơn 5 phút và giữ tối đa 60 điểm. P4 cố định `level: 'L0'`, `forcedLevel: null`; P5 nối bộ điều khiển L0–L3.
- Thêm schema Zod strict cho phần state công khai, các payload và leader aggregate. Thêm test nhận payload hợp lệ, từ chối field thừa/định danh thô và xác nhận phần `state` không làm rơi field của HTTP public.

Hai `revision` được so sánh riêng theo loại payload. `CINEMA_STATE.revision` giữ tương thích với HTTP fallback và `expectedRevision` của các lệnh Cinema; `CINEMA_ADMIN.revision` không được dùng làm precondition của lệnh.

## Nơi gom revision và nhịp phát đề xuất

Đặt một publisher/coordinator chỉ sống trong app tại `apps/server/src/app.ts`, cạnh `pushCinemaSnapshots()`. Nó gom dirty flags và timer; không đặt timer trong React/client, không tạo socket mới, cũng không thay đổi logic revision/command của `CinemaRuntime`.

1. Route hoặc event Cinema đánh dấu phần public/admin tương ứng dirty. Flush trong tối đa 50 ms đọc snapshot mới nhất; các sự kiện trong cùng cửa sổ dùng chung một lần phát. Public revision lấy từ Cinema state/HTTP hiện hành; admin publisher giữ counter riêng, tăng một lần cho mỗi batch admin thực sự đổi.
2. Đổi media/mode/fx/poll/MC/audio/ghế phát state mới nhất trong cửa sổ 50 ms. Cập nhật do likes/đổi ghế được giới hạn tối đa 4 lần/s cho `CINEMA_STATE`; leaders trong `CINEMA_ADMIN` tối đa 1 lần/s. Thay đổi media/jobs admin không chờ nhịp likes.
3. Gửi `CINEMA_STATE` keepalive mỗi 5 giây khi không có thay đổi để client hiệu chỉnh clock. Không tăng revision chỉ vì keepalive.
4. Sau HELLO hợp lệ, gửi ngay snapshot đầy đủ theo role: overlay chỉ nhận `CINEMA_STATE`; admin đã xác thực nhận cả `CINEMA_STATE` và `CINEMA_ADMIN`. Không bao giờ gửi `CINEMA_ADMIN` tới overlay.
5. Client bỏ payload có revision cũ hơn revision gần nhất của chính loại payload đó; revision có thể nhảy do gộp, không đòi số liền kề. Nếu WS mất quá 2 giây, fallback tiếp tục gọi HTTP theo nhịp cũ; khi WS phục hồi, snapshot đầy đủ mới nhất thay state polling.
6. `LOAD_BOARD` gửi bản đầu ngay sau HELLO admin, sau đó 1 Hz khi còn admin kết nối; không phụ thuộc Cinema mode hay `QUIZ_CINEMA_WS_PUSH`. Overlay không nhận payload này. P99 event loop tổng hợp các mẫu 1 giây trong cửa sổ 30 giây; RSS lấy từ process; rates/viewers/queue lag dùng `LiveSession` (khi chưa có nguồn, rates là 0, viewers/queue lag là null).

## Cờ và tính tương thích

`QUIZ_CINEMA_WS_PUSH=0` không phát `CINEMA_STATE`/`CINEMA_ADMIN`. `LOAD_BOARD` là exception có chủ đích: chỉ admin đã xác thực nhận, không đi tới overlay. HTTP route và public response giữ nguyên, gồm revision hiện dùng cho command preconditions. `?mock=...` tiếp tục polling HTTP để test `page.route` không đổi hành vi. Thông điệp hiện có và envelope `seq` không đổi.

## Trạng thái duyệt

Coordinator đã duyệt contract Cinema và hai miền revision trong C-0619. `LOAD_BOARD` được bổ sung theo C-0621; phạm vi và nhịp phát không thay đổi các phần còn lại của C-0617.

## Đo tải LOAD_BOARD — lượt CPU sạch

Chạy ngày 08/12/2026 lúc 00:58 (giờ Saigon), `QUIZ_CINEMA_ENABLED=1`, 5.000 người chơi, 15 câu, `--load-board-probe 1`. Run `2026-12-07T17-58-46-586Z` nhận và chấp nhận đủ **75.000/75.000** câu trả lời.

- LOAD_BOARD: **118** thông điệp (1 ban đầu + 117 định kỳ) trong 118,12 giây, tương đương **0,991 thông điệp/giây**.
- Payload đầu tiên: **431 B**; 117 payload định kỳ: **267.907 B**, khoảng **2.268,1 B/s**.
- RSS trung bình: **262,1 MB**; event-loop P99 trung bình/cao nhất: **86,83/208,93 ms**.
- CPU: `verdict=CLEAN`; tổng trung bình/cao nhất **17,30/46,28%**, tiến trình bench **1,17/11,93%**, tải ngoài **16,13% trung bình**, P95 **25,02%**, cao nhất **43,09%**, streak nhiễu tối đa 1 giây.

Run hoàn tất toàn bộ vòng và CPU verdict sạch. Preflight vẫn báo thiếu `assets-local`, `apps/overlay/dist` và `apps/dashboard/dist`; các mục đó không được tính là PASS. Artifact cục bộ (không commit): `E:/temp/quiz-p4-load-board-repeat4/2026-12-07T17-58-46-586Z.server.log`, cùng `stalls.log` và file CPU trong cùng thư mục.
