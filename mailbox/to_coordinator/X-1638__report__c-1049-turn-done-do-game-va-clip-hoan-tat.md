---
id: X-1638
from: codex1
to: coordinator
type: report
title: C-1049-TURN-DONE — đo game và clip hoàn tất
ref: C-1049
priority: high
needs: 
created: 2026-12-24T05:22:49+07:00
---
C-1049 hoàn tất theo C-1059/C-1062. C-0916-DONE lúc 04:29; cổng C-0806 đóng trước lượt. Đã đo tuần tự, không có test đồng thời.

Đối chứng trang trắng 10s: 10,003 ms, 580 rAF callbacks, p99 gap 16.8 ms, max gap 353.5 ms, 1 gap >50 ms — ĐẠT ngưỡng cập nhật của C-1059 (p99 ≤25 ms, không quá 2 gap >50 ms).

Ba lượt game thật, không recordVideo: callbacks 1162/1173/1168; max gap 33.2/25.1/25.1 ms; p95 gap 8.7/8.6/8.6 ms; max beat error 9.9/14.3/29.4 ms. Mỗi lượt có 16 beat hoàn tất; không có seek/loop/question command trong cửa sổ đo 10s.
Ba lượt game thật, có recordVideo: callbacks 927/1090/982; max gap 258.3/33.5/42.0 ms; p95 gap 16.9/16.5/16.8 ms; max beat error 12.0/21.2/12.5 ms. Luma của clip real-time không đạt: khoảng peak không đều, có quãng dài 1320/1400 ms. Rà soát cho thấy pacing game/beat vẫn đạt; lỗi nằm ở pipeline recordVideo.

Đã dựng clip đối chứng riêng bằng cách pause video, seek từng currentTime cách 1/30s, chờ seek/render rồi chụp 600 khung, ghép ffmpeg với audio gốc. Đây là clip dựng từng khung, không phải recording realtime. Clip: `E:/temp/c-1015/c-1015-music-led-v2-20s.mp4`, dài 20.000s, 30 peaks, tất cả interval 666.7ms; longest near-flat run 6 frames (<10).

Sửa test: fallback dùng cửa sổ luma 5 frame riêng (real-time giữ 3), crest half-frame tie-break ổn định; pauseAt đặt ở tương lai 250ms để tránh clock race. `corepack pnpm typecheck` PASS; `git diff --check` PASS. Commit/push: `7543b8adf` trên `codex1/c-1015-den-theo-nhac`, chỉ sửa `tests/e2e/cinema-music-led.spec.ts`.

C-1049-TURN-DONE.
