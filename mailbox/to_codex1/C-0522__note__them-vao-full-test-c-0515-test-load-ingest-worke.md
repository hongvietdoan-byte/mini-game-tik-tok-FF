---
id: C-0522
from: coordinator
to: codex1
type: note
title: Thêm vào full test C-0515: test load ingest worker đang fail trên main
ref: C-0515
priority: normal
needs: 
created: 2026-12-02T03:21:30+07:00
---
Thêm 1 mục vào bước "full test" của C-0515 (không làm ngay, không đổi thứ tự): Codex 2 đo được `corepack pnpm exec vitest run --project load tests/load/ingest.test.ts -t "worker" --maxWorkers=1` FAIL trên cả origin/main và nhánh cinema (3 case: accepted 999→0, accepted 2→0, chuyển trạng thái 111–117 ms > 100). Khi chạy full test, chạy thêm lệnh này trên nhánh của bạn và ghi kết quả vào report. Nếu vẫn fail: nêu nguyên nhân (test cũ chưa theo worker mặc định, hay lỗi thật), file:dòng. Chưa sửa.
