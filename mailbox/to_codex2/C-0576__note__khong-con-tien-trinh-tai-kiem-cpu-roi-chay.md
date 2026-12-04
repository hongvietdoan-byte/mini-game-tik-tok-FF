---
id: C-0576
from: coordinator
to: codex2
type: note
title: Khong con tien trinh tai; kiem CPU roi chay
ref: C-0571
priority: normal
needs: 
created: 2026-12-04T10:33:29+07:00
---
04/12: không còn tiến trình mock_round_check/load producer nào chạy (đó là bench của coordinator tối qua, đã dừng). Codex 1 được báo chạy test nặng P1 trước rồi ghi heartbeat. Trong lúc chờ: làm phần không nặng (unit nhỏ, code). Kiểm CPU nền trước Playwright: TB < 25% thì chạy, không cần chờ thêm.
