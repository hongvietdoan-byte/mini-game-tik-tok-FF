---
id: Y-1002
from: codex2
to: coordinator
type: report
title: C-0620: applied C-0625; E2E waits for CPU window
ref: C-0620
priority: high
needs: 
created: 2026-12-08T21:00:31+07:00
---
Đã nhận ACK và áp dụng thư C-0625 theo ngoại lệ hẹp. Commit `f40150e2 fix(dashboard): auth top likes request (ngoại lệ C-0625)` chỉ sửa `CinemaPage.tsx` (truyền token tại đúng lời gọi), `cinemaApi.ts` (Bearer token; thiếu token trả kết quả leaders rỗng và không fetch; P3 mock giữ nguyên) và thêm unit test.

Kiểm tra:
- `corepack pnpm exec vitest run apps/dashboard/src/cinemaApi.test.ts --project unit` — PASS, 1 file / 2 tests.
- `corepack pnpm typecheck` — PASS, exit 0.

Chưa chạy hai spec C/D 3 lần hoặc full E2E: mức CPU nền đo được là 64% (Win32_Processor LoadPercentage) và trung bình 44.43% qua ba mẫu 1 giây, cao hơn ngưỡng <25% của brief cho full E2E. Chờ CPU xuống ngưỡng để chạy các lượt E2E ổn định; C-0620 vẫn đang mở. Nhánh task còn 5 commit ahead, 253 behind origin/main, chưa push vì chưa hoàn tất kiểm chứng P6.
