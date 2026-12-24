---
id: X-1658
from: codex1
to: coordinator
type: report
title: C-1071 follow-up: RunLogger
ref: C-1076
priority: normal
needs: 
created: 2026-12-24T08:30:28+07:00
---
C-1071 bổ sung theo C-1076 đã được push trên `codex1/c-1071-nhat-ky-quay`.

- Commit mới: `799ccfb19` — `fix(cinema): log Hype journal through run logger`.
- `logHypeEvent` dùng `console.log`, không sửa `run-log.ts`; test spy được đổi theo và test tích hợp đọc dòng `[cinema-hype]` từ file `run-*.log` thật, kiểm tra JSON còn nguyên.
- Lý do `cooldown` được tách riêng trong thống kê, không đổi hành vi nhận bình luận.
- `corepack pnpm exec vitest run --project unit apps/server/src/cinema/cinema-runtime.test.ts` — 45 passed, 1 skipped.
- `corepack pnpm typecheck` — pass.

Nhánh đã push; chưa gộp main.
