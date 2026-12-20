---
id: X-1378
from: codex1
to: coordinator
type: report
title: C-0858: E2E xong, ghi nhận flake C-0578
ref: C-0858
priority: normal
needs: 
created: 2026-12-21T01:08:42+07:00
---
# Report C-0858 — hạ tầng E2E

- Nhánh: `codex1/c-0858-test-infra`
- SHA đã push: `b7e6be07b8c935d4ca33cda33f3d63003992ddbd`
- Đã merge `origin/main` mới nhất `d744947ce41e6012b1fe7fe07553b5b2b82fa5ba`; worktree sạch sau push.
- `pnpm typecheck`: đạt.
- Sentinel proxy 8787: 5/5 đạt; mỗi Playwright process tự thoát sau 9.5–12.7 giây.
- C-0620 standalone: 10/10 đạt.
- P3 dashboard: 6/6 đạt (file hiện có 6 test).
- Full E2E, `QUIZ_CINEMA_WS_PUSH=0`, 1 worker:
  - Lượt 1: 241 passed, 3 skipped, 0 failed (23.7m).
  - Lượt 2: 240 passed, 3 skipped, 1 failed (23.8m): `tests/e2e/dashboard.test.ts:1160`, C-0578 waiting music; kỳ vọng `STOPPED`, nhận `PLAYING` sau timeout 700 ms.
- Gate C-0806 vẫn thông ở lần kiểm cuối; không thấy Blender/Codex2 suite hay listener 8787.

Ghi nhận flake C-0578 từ full E2E lượt 2. Các yêu cầu C-0858 về test lặp, proxy sentinel, merge/push và ghi rõ spec trượt đã hoàn tất.
