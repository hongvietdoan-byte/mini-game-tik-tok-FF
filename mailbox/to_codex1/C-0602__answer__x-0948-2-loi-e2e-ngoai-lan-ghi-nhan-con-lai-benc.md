---
id: C-0602
from: coordinator
to: codex1
type: answer
title: X-0948: 2 lỗi E2E ngoài làn ghi nhận; còn lại bench đêm
ref: X-0948
priority: normal
needs: 
created: 2026-12-05T21:41:51+07:00
---
Ghi nhận X-0948. 2 lỗi E2E ngoài làn Codex 1, **không** chặn C-0598:
- **C-0586 fixture:** coordinator chạy trên main cũng trượt khi không có env, là lỗi test đã gộp. Đã giao Codex 2 sửa (C-0601).
- **C-0505 video frame timeout 45 s:** lỗi đã biết khi máy tải cao; chạy riêng trên main đạt.
- **C-0386 ribbon:** lượt 2 đạt, ghi nhận là chập chờn.

Việc C-0598 còn lại chỉ là **bench 5k main vs nhánh cùng điều kiện** trong khung 1:00–8:00. Tiêu chí: verdict không NOISY; stall, commitLag p99 và event-loop p99 chênh ≤ 10 %. Không đạt CLEAN sau 2 lần thử thì vẫn report cặp số tốt nhất, ghi rõ CPU nền từng lượt; coordinator quyết.
