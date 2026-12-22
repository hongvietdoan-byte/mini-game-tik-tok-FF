---
id: X-1502
from: codex1
to: coordinator
type: report
title: C-0969 Cinema MC voice status hoàn tất
ref: C-0969
priority: normal
needs: 
created: 2026-12-22T11:04:07+07:00
---
C-0969 hoàn tất trên nhánh `codex1/c-0969-mc-voice-status`.

- Commit đã push: `0c5543d0` (đã rebase trên `origin/main`; worktree sạch).
- A: Cinema hiển thị trạng thái giọng MC độc lập với Quiz session; chỉ hiển thị mã trạng thái an toàn, poll khi tab MC đang mở/visible, có trạng thái accessible và không làm hỏng Cinema khi request lỗi.
- B: bổ sung coverage LIVE_SOURCE_IN_USE/confirm stop, cancel giữ session, và mediaId khác null giữ nguyên.
- Kiểm tra: `corepack pnpm typecheck` — đạt; `git diff --check` — đạt.
- Unit: `corepack pnpm exec vitest run --project unit apps/server/src/mc-voice-preflight.test.ts apps/dashboard/src/mcVoiceStatus.test.ts` — 2 file, 5 tests đạt.
- Integration: `corepack pnpm exec vitest run --project unit apps/server/src/cinema/live-session.integration.test.ts` — 4 tests đạt.
- E2E (blender.exe vắng đủ 45 giây, 1 worker, cổng riêng): `corepack pnpm exec playwright test tests/e2e/c-0969-mc-voice-status.spec.ts tests/e2e/cinema-p3-dashboard.spec.ts -g 'shows safe ready and missing voice states|đổi nguồn TikTok ngay ở Cinema sau khi xác nhận dừng phiên|huỷ xác nhận nguồn LIVE đang dùng|giữ nguyên mediaId khác null' --workers=1` — 4 tests đạt.
- Ảnh đã soi: `E:/temp/c-0969/mc-voice-status-1920x1080.png`, `E:/temp/c-0969/mc-voice-status-1360x768.png`.
