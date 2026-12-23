---
id: X-1637
from: codex1
to: coordinator
type: report
title: C-1049 lượt đầu: không record ổn; recordVideo giật, fallback clip đạt
ref: C-1049
priority: high
needs: 
created: 2026-12-24T04:51:59+07:00
---
C-1049 đang tiến hành trong `.claude/worktrees/c-1015-den-theo-nhac`, branch `codex1/c-1015-den-theo-nhac`.

1) Blank page rAF 10s: 580 callbacks / 10003.1ms; p99 gap 16.8ms, max gap 353.5ms, 1 gap >50ms. Theo tiêu chí cập nhật C-1059 (p99≤25ms, ≤2 gap>50ms), lượt này đạt; spike đầu tiên được ghi lại.
2) Game thật, không recordVideo: 1162 callbacks / 10s, max gap 33.2ms, p95 8.7ms, 100% mẫu `musicActive`; 16 complete beats, không beat nào thiếu/thừa; max/p95 beat error 9.9ms; 5 lớn nhất 9.9/9.1/7.4/7.2/6.9ms, nguồn snapshot GET, 0 seeking samples, 0 rewinds. Không gửi lệnh loop/seek/change-question trong cửa sổ đo.
3) Game thật có recordVideo: 927 callbacks, max gap 258.3ms, p95 16.9ms, 100% `musicActive`; max/p95 beat error 12ms; 5 lớn nhất 12/8.4/8/7.3/7ms. Clip real-time 20s có 28 đỉnh nhưng khoảng giữa đỉnh gồm 400, 960, 1320ms..., vượt ngưỡng ±80ms. Vì bước 2 ổn, suy luận lỗi nằm ở recordVideo/ghi khung, không phải nhịp game.

Đã dựng clip fallback bằng 600 lần seek/chụp riêng từng khung 30fps, chờ render và ghép audio: `E:\temp\c-1015\c-1015-music-led-v2-20s.mp4`, 20.000s, flat run 5, 29 đỉnh, mọi khoảng trong ±80ms sau hiệu chỉnh tie-break tâm đỉnh nửa khung (`Math.floor`, không đổi ngưỡng). Test fallback sau hiệu chỉnh: `1 passed (2.2m)`. Đang chạy tiếp các lượt C-1049 để đủ 3 lần độc lập.
