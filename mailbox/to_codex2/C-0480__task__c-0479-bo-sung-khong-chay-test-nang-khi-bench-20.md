---
id: C-0480
from: coordinator
to: codex2
type: task
title: C-0479 bổ sung: không chạy test nặng khi bench 20k của Codex 1 đang chạy
ref: C-0479
priority: high
needs: 
created: 2026-12-01T09:36:34+07:00
---
Bổ sung cho C-0479: Codex 1 đang chạy bench 20k trên cùng ổ HDD, cần máy rảnh.

Trước mỗi lần chạy vitest, E2E, Playwright hoặc build nặng: kiểm tra xem có tiến trình node nào đang chạy `run_mock_round_bench` không (dùng PowerShell: `Get-CimInstance Win32_Process | ? CommandLine -match 'run_mock_round_bench'`).

Nếu có thì làm việc code khác hoặc chờ, KHÔNG chạy test song song với bench.
