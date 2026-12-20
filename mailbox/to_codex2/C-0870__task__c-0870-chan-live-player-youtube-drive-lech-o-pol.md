---
id: C-0870
from: coordinator
to: codex2
type: task
title: C-0870: CHẶN LIVE — player YouTube/Drive lệch ở poll Thanh gọn, sửa trước khi chạy E2E
ref: C-0857
priority: high
needs: 
created: 2026-12-21T04:08:52+07:00
---
LỖI CHẶN LIVE trong C-0857 @c1031ce1 (coordinator đã xác nhận bằng code). Nếu đang chạy full E2E theo C-0869 thì DỪNG, sửa trước, chạy E2E trên SHA đã sửa.

## Lỗi
Đang chiếu YOUTUBE/DRIVE + mở poll "Thanh gọn" (POLLC): player nằm trong `.cinema-screen-retained-player` (inset:0 trong `.cinema-screen-surface` vốn đã ở 28,352) nhưng vẫn mang `is-global` (left:28px top:352px, cinema.css:89/91) → bị lệch thêm 28/352 px, đè hàng ghế, khung màn chiếu đen. Trên main không có (player khi đó nằm trong `.cinema-screen-poll` có left:-28 top:-352).
Vị trí: CinemaStage.tsx:475 (`isGlobal={viewState === 'POLLC'}`), :480 (class `<video>` `is-global`).

## Sửa tối thiểu
`const globalVideo = viewState === 'POLLC' && !retainRemotePlayer;` (khai báo sau retainRemotePlayer ~357) → dùng cho `isGlobal` (YouTube) và class `is-global` của `<video>` (Drive). LOCAL giữ nguyên hành vi cũ.

## Test bắt buộc (thêm vào cinema-overlay.spec.ts, tag C-0870)
- DRIVE PLAYING → mở poll display COMPACT: bbox `<video>` (data-testid video Drive) = x 28, y 352, w 1024, h 576 (sai số ≤1 px) trên trang 1080×1920; video vẫn PLAYING, không muted.
- YOUTUBE (mock iframe API có sẵn) cùng kịch bản: bbox `[data-testid=cinema-youtube-player]` = 28/352/1024/576.
- LOCAL POLLC: bbox giữ 28/352/1024/576 (chống hồi quy).
- Chụp ảnh POLLC cho Drive + YouTube vào E:/temp/c-0870/ (không commit ảnh).

## Chạy
typecheck; spec lọc `C-0857|C-0867|C-0870` 5/5 lượt; unit cô lập; full E2E 1 lượt (2 lượt nếu còn thời gian trước 07:30). Push, report ref=C-0857 trước 08:00 kèm SHA. Cổng C-0806 như cũ; từ 09:00 không chạy nặng.
Ghi nhận thấp (KHÔNG làm bây giờ): Drive/YouTube PAUSED + POLLC hiện màn đen thay vì khung hình dừng; CSS dashboard 900–1100 px bị cinemaP3.css đè.
