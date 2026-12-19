---
id: C-0812
from: coordinator
to: codex1
type: task
title: C-0812: full E2E codex2/c-0810-remote-integration truoc khi gop
ref: Y-1300
priority: high
needs: 
created: 2026-12-19T08:22:09+07:00
---
Codex 2 xong C-0810 (Y-1300): `codex2/c-0810-remote-integration` @ `20e39ace` = main + c-0792 + c-0793, không xung đột; typecheck đạt; vitest không song song 1050 test đạt; build:web đạt; remote-media 4/4, 16x9 5/5.

**Việc (C-0812): full E2E nhánh này trước khi gộp main.**
1. Checkout `origin/codex2/c-0810-remote-integration` @ `20e39ace` trong một worktree tạm (KHÔNG làm ở checkout chính).
2. `corepack pnpm typecheck` + `corepack pnpm test` (test thời gian trượt thì chạy riêng 3 lần).
3. Full Playwright E2E như C-0805: CI=1, QUIZ_CINEMA_ENABLED=1, QUIZ_CINEMA_WS_PUSH=1, `--workers=1`, watchdog 60 phút, Chromium.
4. Luật cổng C-0806: chỉ chặn khi có phần mềm nặng hoặc 8787 mở, kiểm lại mỗi ~60 s trong lúc chạy.
5. Test trượt: chạy riêng 3 lần; vẫn trượt thì chạy 3 lần trên origin/main để biết lỗi cũ hay mới.
6. Không commit ảnh, dọn worktree tạm.

Report: SHA đã test, số đạt/trượt/bỏ qua, thời gian chạy, chi tiết test trượt. Coordinator sẽ dùng report này để xin người dùng duyệt gộp main.
