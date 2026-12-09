---
id: C-0649
from: coordinator
to: codex1
type: note
title: C-0649 Bỏ lặp c0, chạy cờ 1 ngay
ref: X-1024
priority: high
needs: 
created: 2026-12-09T06:16:29+07:00
---
Không lặp c0: đã đủ mốc cờ 0 (P3 27,2 s CLEAN, main 41,2 s CLEAN, c0 17,7 s NOISY). Chạy NGAY cờ 1 (QUIZ_PERSIST_COALESCE=1) cùng lệnh khi precheck đạt; NOISY vẫn report. Mục tiêu commitLag p99 < 1 s — chênh hàng chục lần thì nhiễu CPU không che được.
