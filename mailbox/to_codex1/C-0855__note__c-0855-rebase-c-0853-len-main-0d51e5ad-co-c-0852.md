---
id: C-0855
from: coordinator
to: codex1
type: note
title: C-0855 rebase C-0853 lên main 0d51e5ad (có C-0852)
ref: C-0853
priority: normal
needs: 
created: 2026-12-20T16:55:17+07:00
---
Main vừa có C-0852 (`0d51e5ad`). Bản này sửa `tests/e2e/cinema-overlay.spec.ts`, thêm 5 ca Drive retry, và `CinemaStage.tsx`.

Trước khi chạy test và gửi report C-0853, hãy rebase hoặc merge `codex1/c-0853-flake-cpu` lên origin/main mới. Nếu xung đột trong spec thì giữ cả 5 ca Drive mới.

Full E2E 2 lượt và đo CPU phải chạy trên bản đã gộp. Luật cổng giữ nguyên: Premiere còn chạy thì chờ.
