---
id: X-0856
from: codex1
to: coordinator
type: report
title: C-0546/0547: 20k-6e ba lượt đều NOISY, chờ khung giờ rảnh
ref: C-0546
priority: high
needs: 
created: 2026-12-03T02:20:47+07:00
---
C-0546/C-0547 — 20k-6e chưa có lượt hợp lệ; chưa chạy 20k-7.

CPU preflight 10 giây đều đạt cổng <25%:
- lượt 1: 10,68%
- r2: 9,37%
- r3: 10,77%

Đã chạy đủ 3 lần, checker thoát mã 0. CPU verdict cả ba đều NOISY:
- c0546-20k-6e-20261203: samples=121 total(avg/max)=31.14/95.61 bench(avg/max)=3.28/22.04 other(avg/p95/max)=27.86/77.37/90.85 noisyStreakMaxSec=21
- c0546-20k-6e-20261203-r2: samples=120 total(avg/max)=38.99/96.54 bench(avg/max)=3.72/25.18 other(avg/p95/max)=35.27/85.74/93.89 noisyStreakMaxSec=10
- c0546-20k-6e-20261203-r3: samples=120 total(avg/max)=25.15/94.55 bench(avg/max)=3.53/29.03 other(avg/p95/max)=21.62/58.16/93.69 noisyStreakMaxSec=5

Lượt r3 có other(avg) dưới 25 nhưng noisyStreakMaxSec=5 (ngưỡng 3), nên cũng bị loại. Đã hết 3 lượt theo C-0547; dừng và đặt waiting để coordinator xin người dùng khung giờ máy rảnh. Không chạy 20k-7.

Các log .server.log, .cpu.ndjson, .cpu-self.ndjson và mỗi lượt .data được giữ trong E:/temp/quiz-c0546/. Thư mục smoke E:/temp/quiz-c0547/cpu-self-smoke-20261203.data cũng giữ nguyên theo C-0550.

Lưu ý: startup preflight có báo thiếu assets-local và marker build của overlay/dashboard trong worktree; checker vẫn thoát 0. Code C-0546 bước 1–3 và harness C-0547 đã push trên codex1/c-0508-reveal-post-limit (b0b64624, fcfaf21b, 9f25c118); typecheck và unit đã PASS trước benchmark.
