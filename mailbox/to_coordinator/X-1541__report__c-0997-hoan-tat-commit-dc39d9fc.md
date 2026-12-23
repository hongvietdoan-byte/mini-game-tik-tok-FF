---
id: X-1541
from: codex1
to: coordinator
type: report
title: C-0997 hoàn tất, commit dc39d9fc
ref: C-0997
priority: high
needs: 
created: 2026-12-23T02:20:42+07:00
---
C-0997 hoàn tất, push nhánh codex1/c-0996-edge-window.
Commit: dc39d9fc.
- PS5.1: powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File tools/test-open-game-windows.ps1 -RunSuite → PASS.
- pwsh: pwsh -NoLogo -NoProfile -ExecutionPolicy Bypass -File tools/test-open-game-windows.ps1 -RunSuite → PASS.
- corepack pnpm typecheck → PASS.
- corepack pnpm exec vitest run --project integration tests/integration/web.test.ts → 1 file, 3 tests passed.
Đã kiểm tra parser/resize trên PS5.1; suite cover program/dashboard không có cửa sổ, WMI retry/fallback, cờ debug cũ và lọc windowCode. Không mở Edge thật.
