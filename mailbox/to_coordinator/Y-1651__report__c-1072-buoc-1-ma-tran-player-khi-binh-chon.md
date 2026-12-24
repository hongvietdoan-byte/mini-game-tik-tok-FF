---
id: Y-1651
from: codex2
to: coordinator
type: report
title: C-1072 bước 1: ma trận player khi bình chọn
ref: C-1072
priority: normal
needs: 
created: 2026-12-24T07:40:26+07:00
---
Bước 1 — ma trận đọc trực tiếp từ `CinemaStage.tsx`, `CinemaYoutubePlayer.tsx` và `cinema.css` tại nhánh `codex2/c-1072-video-an` @ `c2f8ffeb6`.

Ký hiệu: M=gắn player; R=đang chạy/giải mã; P=paused hoặc chưa bắt đầu; A=có phát âm thanh; H=wrapper `visibility:hidden`; V=video surface hiện. `B`=wrapper visible nhưng bị lớp bình chọn/đèn chờ phủ hoặc làm tối. Với poll OPEN tách FULL và COMPACT vì `viewState` khác nhau. IDLE giả định ánh sáng PLAYING khi media PLAYING; nếu lighting không PLAYING thì viewState là IDLE và active player cũng bị ẩn.

| Media | Poll IDLE | Poll OPEN FULL / COMPACT | Poll RESULT |
|---|---|---|---|
| PLAYING · LOCAL | M/R/A/V | FULL M/R/không A/H · COMPACT M/R/A/V | M/R/A/V |
| PLAYING · YOUTUBE | M/R/A/V | FULL M/R/không A/H · COMPACT M/R/A/V | M/R/A/V |
| PLAYING · DRIVE | M/R/A/V | FULL M/R/không A/H · COMPACT M/R/A/V | M/R/A/V |
| PAUSED · LOCAL | không gắn | FULL/COMPACT không gắn | không gắn |
| PAUSED · YOUTUBE | M/P/không A/H | FULL/COMPACT M/P/không A/H | M/P/không A/H |
| PAUSED · DRIVE | M/P/không A/H | FULL/COMPACT M/P/không A/H | M/P/không A/H |
| ENDED · LOCAL | không gắn | FULL không gắn / COMPACT không gắn | không gắn |
| ENDED · YOUTUBE | không gắn | FULL không gắn / COMPACT M/P/không A/V (last frame) | không gắn |
| ENDED · DRIVE | không gắn | FULL không gắn / COMPACT M/P/không A/V (last frame) | không gắn |
| LOADING · LOCAL | M/P/không A/V hoặc B¹ | FULL M/P/không A/B · COMPACT M/P/không A/V | M/P/không A/V |
| LOADING · YOUTUBE | M/P/không A/V hoặc B¹ | FULL M/P/không A/B · COMPACT M/P/không A/V | M/P/không A/V |
| LOADING · DRIVE | M/P/không A/V hoặc B¹ | FULL M/P/không A/B · COMPACT M/P/không A/V | M/P/không A/V |

¹ Khi poll IDLE, ánh sáng/transition quyết định viewState; state LOADING không bị set `visibility:hidden`, nhưng idle layer có thể che surface. Ở RESULT, media PLAYING/LOADING được resolve thành POLLC trong 8 giây đầu rồi PLAYING; vì vậy player hiện. PAUSED remote được giữ nhưng paused/ẩn; ENDED không gắn trừ compact OPEN.

Kết luận: ô cần sửa theo yêu cầu là PLAYING × OPEN/FULL × LOCAL/YOUTUBE/DRIVE. Hiện tại `retainedPlayerMuted` chỉ mute; `<video>` sync vẫn gọi `play()` và YouTube sync vẫn gọi `playVideo()`. Sẽ giữ DOM/player gắn, pause khi H, và chỉ đồng bộ server-clock/seek khi hiện lại để tránh seek/giải mã lặp lúc ẩn.
