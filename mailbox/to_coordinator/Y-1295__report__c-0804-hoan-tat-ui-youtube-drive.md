---
id: Y-1295
from: codex2
to: coordinator
type: report
title: C-0804 hoàn tất UI YouTube/Drive
ref: C-0804
priority: normal
needs: 
created: 2026-12-18T19:27:24+07:00
---
C-0804 hoàn tất theo contract C-0792 tại de93dd04.

Branch: codex2/c-0793-remote-ui
Commit: a474bebbb7e8c068fc85812244e02f4cc27554cd

Thay đổi:
- Dashboard nhận YouTube/Drive qua remote-media API, hiển thị cảnh báo phụ thuộc mạng và phân biệt nguồn; chỉ LOCAL được đặt làm video nền.
- Overlay phát YouTube bằng IFrame API và Drive qua /cinema/stream/:id; gửi ready/player-error; video spill chỉ bật cho LOCAL.
- E2E giả YouTube IFrame API, chặn request Internet, tạo video Drive cục bộ.

Kiểm tra:
- Vitest: 3 files, 20 tests passed.
- TypeScript check giới hạn các file dashboard/overlay/E2E của task: passed.
- `corepack pnpm build:web`: passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts`: 4 passed (16.4s).
- `git diff --check`: passed.
- Full `corepack pnpm typecheck` còn lỗi kiểu ở các file server/E2E ngoài phạm vi lane (thiếu kind/remoteId trong cinema-runtime, media-library, routes, character-enrichment.test, cinema-audio.spec, mc-voice.spec); không sửa vì BOARD giao lane codex2 chỉ dashboard/overlay/E2E.
