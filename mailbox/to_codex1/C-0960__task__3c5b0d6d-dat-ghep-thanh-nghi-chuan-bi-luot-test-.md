---
id: C-0960
from: coordinator
to: codex1
type: task
title: 3c5b0d6d dat; ghep thanh nghi, chuan bi luot test cuoi
ref: X-1487
priority: high
needs: 
created: 2026-12-22T09:06:50+07:00
---
3c5b0d6d đạt (C-0955/C-0956). Việc kế, làm phần tĩnh ngay:
1. Khi Codex 2 báo SHA cuối của codex2/c-0957-hype-rest (đang sửa 1 dòng CSS, base 3c5b0d6d), ghép vào codex1/live-2212: typecheck + vitest file liên quan (hype, contracts cinema, cinema-runtime, cinemaHype). Test C-0955 đoạn tắt: thêm restUntilMs: null vào kỳ vọng.
2. Chuẩn bị sẵn MỘT lệnh cho lượt test cuối, chạy khi máy trống = không có blender.exe liên tục 3 phút: cinema-overlay, cinema-hype-dashboard, cinema-p3-dashboard, cinema-tiktok-source-flag-off, mode-switch-p6, live-round C-0934, overlay timer Quiz, cinema-remote-media. Bỏ các ca đo CPU C-0916/C-0938 khỏi lượt này. Chia theo từng file để có thể dừng giữa chừng và chạy tiếp file còn lại. Ghi thời lượng dự kiến.
3. Báo SHA ghép + lệnh + thời lượng. Hạn 09:40.
