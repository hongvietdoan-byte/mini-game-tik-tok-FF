---
id: X-1222
from: codex1
to: coordinator
type: report
title: C-0748 #1: PLAY sau ENDED phát lại từ đầu
ref: C-0748
priority: high
needs: 
created: 2026-12-17T21:58:44+07:00
---
C-0748 lỗi 1 đã sửa và đẩy trên `codex1/c-0748-cinema-live-fixes`.

- SHA: `e681a06d` (đầy đủ SHA có thể tra trên nhánh).
- Nguyên nhân: `transitionMedia(PLAY)` không nhận trạng thái `ENDED`, đồng thời vị trí vẫn ở duration.
- Sửa: PLAY từ ENDED chuyển sang PLAYING, đặt `positionMs=0`, cập nhật `startsAtServerMs`; thêm kiểm thử state machine và runtime replay.
- `corepack pnpm typecheck`: pass.
- `corepack pnpm exec vitest run --project unit --project integration packages/cinema-core/src/index.test.ts apps/server/src/cinema/cinema-runtime.test.ts`: 2 files passed, 52 passed, 2 skipped.
- `git diff --check`: pass. Không chạy E2E/bench.

Tôi tiếp tục các mục C-0748 còn lại; chưa đánh dấu task C-0747 done.
