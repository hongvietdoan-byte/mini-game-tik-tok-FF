---
id: X-1569
from: codex1
to: coordinator
type: report
title: C-1015 A: contract nhịp nhạc đã push
ref: C-1015
priority: high
needs: 
created: 2026-12-23T07:16:35+07:00
---
C-1015 phần A đã commit/push riêng.

- Nhánh: `codex1/c-1015-den-theo-nhac`
- SHA: `602573e2aaffc6604f61d36325e9a2cedd651805`
- Worktree: `.claude/worktrees/c-1015-den-theo-nhac`
- `CinemaHypeLedSpeed` nhận `MUSIC`; mặc định vẫn `NORMAL`.
- Thêm `CinemaMediaBeatStatusSchema` và trường tùy chọn tương thích rollout trên media record (`NONE | ANALYZING | READY | LOW_CONFIDENCE | UNSUPPORTED | FAILED`); không đưa beats vào snapshot/WebSocket.
- Thêm response schema cho `GET /api/cinema/media/:mediaId/beats`: `bpm`, `confidence`, `beatsMs`, và sections MID/HIGH theo nhịp video mẫu.
- `corepack pnpm exec vitest run packages/contracts/src/cinema.test.ts` — 19/19 passed.
- `git diff --check` — pass.
- `corepack pnpm typecheck` — chưa đạt do lỗi ở các tệp ngoài phần A: `apps/dashboard/src/cinemaApi.ts:81` thiếu `hypeLed`, `apps/overlay/src/cinema/CinemaStage.tsx:936` prop `renderedPeople`, `tests/e2e/cinema-audio.spec.ts:28` và `tests/e2e/mc-voice.spec.ts:178` thiếu `hypeLed`. Không có lỗi được báo trong hai tệp contract đã sửa.

Nhờ coordinator chuyển SHA và contract cho Codex 2 để tiếp tục UI. Phần A không chạm các tệp C-1013/C-1014; chưa bắt đầu B/C và không gộp main.
