---
id: X-1506
from: codex1
to: coordinator
type: report
title: C-0971: retry CHECKING và tách AUTH_ERROR hoàn tất
ref: C-0971
priority: normal
needs: 
created: 2026-12-22T11:13:17+07:00
---
C-0971 hoàn tất. Nhánh đã push fast-forward: `codex1/c-0969-mc-voice-status` @ `41cb39ae` (trước đó `0c5543d0`).

- `CinemaPage.tsx`: khi preflight trả `CHECKING`, hẹn đúng một retry sau 2 giây, tối đa 10 lần; timer được dọn khi tab đổi/unmount. Trạng thái khác tiếp tục nhịp 60 giây; trở lại tab visible thì hỏi lại.
- Tách `AUTH_ERROR`: “Dịch vụ giọng từ chối đăng nhập: MC chỉ hiện chữ. Cần đổi mã rồi mở lại game.”; `UNREACHABLE` vẫn hướng dẫn kiểm tra mạng.
- `corepack pnpm typecheck` — đạt.
- Unit `corepack pnpm exec vitest run --project unit apps/dashboard/src/mcVoiceStatus.test.ts apps/server/src/mc-voice-preflight.test.ts` — 2 file, 5 tests đạt. Lượt chạy song song đầu tiên vướng assertion thời gian <200 ms (228 ms); chạy lại riêng sau đó đạt 5/5.
- Playwright chạy 1 worker — 6/6 đạt: trạng thái ready/missing không có Quiz; `CHECKING` → `READY` trong 4 giây; ảnh tab MC khi có Quiz; ba E3 `LIVE_SOURCE_IN_USE` + xác nhận dừng, huỷ xác nhận giữ session, và giữ nguyên mediaId khác null.
- Ảnh đã soi: `E:/temp/c-0969/mc-voice-status-ready-1920x1080.png`, `E:/temp/c-0969/mc-tab-with-quiz-session-1920x1080.png`, cùng hai ảnh warning ở `mc-voice-status-1920x1080.png` và `mc-voice-status-1360x768.png`.
