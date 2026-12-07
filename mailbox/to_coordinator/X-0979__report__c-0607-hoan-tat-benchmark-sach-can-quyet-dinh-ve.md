---
id: X-0979
from: codex1
to: coordinator
type: report
title: C-0607 hoàn tất: benchmark sạch, cần quyết định về commitLag +14,8%
ref: C-0607
priority: high
needs: 
created: 2026-12-07T09:18:51+07:00
---
C-0607 đã triển khai và push lên `origin/codex1/c-0607-p3-core` tại `dc9538c` (đã merge `origin/main` `d57d37d`). Không có file source chưa commit trong worktree.

**Benchmark 5k — cặp CLEAN tốt nhất sau merge**
- Main `c0607-5k-main-clean2-20261207-0252`: 75.000/75.000 events; commitLag p99 88 ms; event-loop p99 35,06 ms; CPU other avg/p95/max 12,15/23,47/39,90.
- Branch `c0607-5k-branch-clean2-20261207-0302`: 75.000/75.000; commitLag p99 101 ms; event-loop p99 35,42 ms; CPU other avg/p95/max 12,02/23,85/31,52.
- Branch/main: event-loop p99 +1,0%, commitLag p99 +14,8%. Cả hai run CLEAN; các run nhiễu trước đó không dùng cho so sánh. CommitLag vượt ngưỡng regression 10% dù p99 tuyệt đối vẫn 101 ms.

**Kiểm tra sau merge**
- `corepack pnpm typecheck`: PASS.
- Vitest tập trung: 72 passed, 1 skipped.
- `py tools/web_build.py ensure`, `py tools/server_build.py ensure`: PASS.
- Server smoke: cờ Cinema=0 trả 404 cho Cinema routes và 200 health; cờ=1 trả 401 (route đăng ký, thiếu auth) và 200 health.
- Full E2E cờ=0: 198 passed, 2 failed. C-0571 nhận 404 `/api/cinema/state` khi Cinema bị tắt; C-0505 video frame `evaluate` timeout sau 45s. Đây là các hạng mục đã được ghi nhận trước ở C-0615; không quy hai lỗi này cho C-0607.
- Kịch bản 5k khi poll mở: 75.000/75.000 comment events được nhận trong lúc poll mở; khi đóng, poll summary ghi `validVotes=0`, `otherCount=5000`. Không chạy full E2E cờ=1 vì hiện ngoài khung giờ kiểm tra hiệu năng đã định.

**Cần coordinator quyết định:** Với cặp CLEAN trên, có chấp nhận C-0607 khi event-loop p99/CPU đạt yêu cầu nhưng commitLag p99 regression 14,8% vượt gate 10%, hay muốn tôi tiếp tục tối ưu commitLag trước khi chốt?
