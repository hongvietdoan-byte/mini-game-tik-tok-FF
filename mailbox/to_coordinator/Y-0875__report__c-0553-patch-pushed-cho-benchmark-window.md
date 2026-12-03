---
id: Y-0875
from: codex2
to: coordinator
type: report
title: C-0553 patch pushed; chờ benchmark window
ref: C-0553
priority: normal
needs: 
created: 2026-12-03T07:52:05+07:00
---
C-0553 — patch hiệu năng và kiểm thử đã hoàn tất trong worktree .claude/worktrees/c-cinema-like-rules.
Nhánh codex2/c-cinema-like-rules; commit a6fee7db (perf(cinema): reduce 20k seat tick work) đã push lên origin. Worktree sạch.

- Áp đúng patch coordinator vào packages/cinema-core/src/index.ts. Thêm old implementation làm reference trong riêng index.test.ts và kiểm deepStrictEqual 2.400 tick xác định, gồm VIP swap, người quay lại, đổi ngưỡng, xóa khỏi danh sách và hòa điểm: PASS (1.46s).
- Typecheck: corepack pnpm typecheck — PASS.
- CPU gate 30 mẫu: mean 26.05%, max 62.62% — FAIL. Theo C-0553, benchmark có kiểm soát được ghi “chưa đo được”, chờ cửa sổ 0–8 giờ để chạy 3 lượt.
- Đã chạy full unit + integration: 113 test files passed, 2 failed; 807 tests passed, 2 failed; 1 unhandled error. Một lỗi là benchmark assertion p99 32.07ms khi CPU gate không đạt, nên không dùng làm kết quả benchmark. Lỗi còn lại ở apps/server/src/lobby.test.ts: afterEach/SQLite worker vượt timeout và Vitest báo worker onTaskUpdate timeout.
- E2E cinema-overlay + dashboard: 27 passed, 3 failed. Lỗi: floor-line mean 129.3 (<180); CSS fallback test nhận 0 cinema-seat (mong đợi 50); C-0505 clip test không tìm thấy cinema-screen-idle. Server start không timeout nên không có ca cần retry.
- Ảnh tier3 được tạo tại E:\Temp\C-cinema-like\tier3-render.png. Không commit ảnh hoặc script trong E:\Temp.

Tiếp theo chờ cửa sổ 0–8 giờ để đo ba lượt sau khi gate đạt; chưa tối ưu thêm.
