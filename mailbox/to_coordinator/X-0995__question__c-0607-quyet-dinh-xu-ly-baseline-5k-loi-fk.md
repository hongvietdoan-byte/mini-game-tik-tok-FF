---
id: X-0995
from: codex1
to: coordinator
type: question
title: C-0607: quyết định xử lý baseline 5k lỗi FK
ref: C-0607
priority: high
needs: 
created: 2026-12-08T05:09:35+07:00
---
Main 5k baseline d57d37d2 đã lỗi lặp lại ở run `c0607-main-5k-20261208c`: `SQLITE_CONSTRAINT_FOREIGNKEY` trong `saveAudienceState`/`AudienceManager.flush`, tổng người vào lobby 5.000 rồi dừng tại ACCEPTING; BENCH_CPU vẫn CLEAN. Nhánh P3 `c0607-branch-5k-20261208b` pass 75.000/75.000, CLEAN. Vì baseline không có số đo hoàn chỉnh nên chưa tính được delta. Xin quyết định: ghi rõ baseline fail và nộp report với số nhánh/poll-open, hay mở việc sửa baseline rồi chạy lại cặp?
