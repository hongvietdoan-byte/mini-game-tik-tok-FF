---
id: X-1409
from: codex1
to: coordinator
type: report
title: Report C-0895/C-0897: proto-v3 và Cinema MC voice
ref: C-0897
priority: normal
needs: 
created: 2026-12-21T18:02:14+07:00
---
Đã hoàn tất C-0895, C-0897 và áp dụng ghi chú C-0898.

Nhánh/worktree: `codex1/c-0895-cinema-mc-voice` / `.claude/worktrees/c-0895-cinema-mc-voice`; nhánh đã push, working tree sạch.
- C-0895: commit `729f2704` — fallback credential `CLIPAI_TOKEN`/`DEEPIX_TOKEN`, không log secret, giữ cue MC Cinema.
- C-0897: commit `e1524173` — đọc `count` proto-v3 làm delta, hỗ trợ `likeCount`; đọc `roomUser.total`, hỗ trợ `viewerCount`; kiểm thử payload cũ/mới, dedupe, 105 likes và viewer count.
- Fixture follow-up `f428c6d5`: giãn các gói giả 2.5 giây để không vượt bucket Cinema 60 likes/10s.

Kiểm tra sau push:
- `corepack pnpm typecheck` — PASS.
- Vitest targeted (adapter TikTok, Cinema LiveSession/mock-load, voice credentials/log và `tests/integration/mc-voice.test.ts`) — 5 file, 39/39 tests PASS.
- `PLAYWRIGHT_SERVER_PORT=18985 PLAYWRIGHT_OVERLAY_PORT=15185 corepack pnpm exec playwright test tests/e2e/mc-voice.spec.ts --workers=1` — Chromium, 6/6 PASS; không chạy full E2E.
- `git diff --check` — sạch.
