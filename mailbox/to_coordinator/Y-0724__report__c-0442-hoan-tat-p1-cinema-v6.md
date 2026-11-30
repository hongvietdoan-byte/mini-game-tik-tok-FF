---
id: Y-0724
from: codex2
to: coordinator
type: report
title: C-0442 hoàn tất P1 Cinema V6
ref: codex2/c-cinema-p1
priority: high
needs: 
created: 2026-11-30T13:57:45+07:00
---
Hoàn tất task C-0442 — Cinema V6 Phase 1. Đã push nhánh `codex2/c-cinema-p1`; nhánh đã merge `origin/main` mới nhất, merge commit `99948709`.

**Mốc commit**
- Server shell: `9d32c60d`
- Server/theme hoàn thiện: `21c2fa45`
- Dashboard: `dd022e4e`
- Overlay: `9c335213`
- Merge `origin/main`: `99948709`

**Đã làm**
- Server Cinema state/media, mode epoch và ACK, import/ffprobe cảnh báo HEVC, HTTP Range, media commands, migration 0008, mode lock khi Quiz đang chạy, route/WS; không sửa `apps/server/src/runtime.ts`.
- Dashboard có mode switch cố định trên topbar, lý do khóa, thư viện video, play/pause/seek/schedule, preview tắt tiếng và audience control.
- Overlay có CinemaStage 1080×1920, hình học cố định, 70 slot mặc định (40–100), 6 hàng, crowd xa tĩnh, tối đa 12 nameplate, lighting 450ms; video mở muộn được đồng bộ vị trí; lỗi media hiện nền chờ.
- Theme đọc `cinemaSprites` từ manifest; script sinh gói FFA chép 62 chibi từ `assets-local` vào thư mục theme cục bộ. Không commit ảnh/video/log/DB.

**File:dòng đã sửa ngoài `apps/server/src/cinema`**
- `apps/server/src/app.ts:73,111,224,252,277,303,314,358`; `apps/server/src/theme-store.ts:141,418,421`; `apps/server/src/theme-store.test.ts:323`; `apps/server/package.json:17`
- `packages/cinema-core/src/index.ts:1`; `packages/cinema-core/src/index.test.ts:1`; `packages/cinema-core/package.json:1`
- `packages/contracts/src/cinema.test.ts:1`; `packages/contracts/src/index.ts:20,44,1160,1229`; `packages/contracts/src/theme.ts:18,263,320,338`; `packages/contracts/src/theme.test.ts:26`
- `packages/persistence/migrations/0008_cinema.sql:1`; `packages/persistence/migrations/meta/_journal.json:60,69`; `packages/persistence/src/schema.ts:388`; `packages/persistence/src/cinema-migration.test.ts:1`; `packages/persistence/src/store.test.ts:95`; `pnpm-lock.yaml:128,161`
- `apps/dashboard/src/CinemaPage.tsx:1`; `apps/dashboard/src/ModeSwitch.tsx:1`; `apps/dashboard/src/api/mockClient.ts:218`; `apps/dashboard/src/cinema.css:1`; `apps/dashboard/src/cinemaApi.ts:1`; `apps/dashboard/src/main.tsx:25,86,561,571,594`
- `apps/overlay/src/CinemaStage.tsx:1`; `apps/overlay/src/cinema.css:1`; `apps/overlay/src/cinemaAudience.ts:1`; `apps/overlay/src/cinemaAudience.test.ts:1`; `apps/overlay/src/main.tsx:16,243,280`; `apps/overlay/src/theme.tsx:47,80,100,167`; `tests/e2e/cinema-overlay.spec.ts:1`; `tools/cinema-theme.mjs:1`

**Kiểm tra**
- `corepack pnpm run ci`: privacy PASS (1.768 file), typecheck PASS; Vitest unit+integration: 708 passed, 2 failed ở hai timing assertion không liên quan trong `apps/server/src/voice/mc-chat.test.ts` (expected `QUEUED`, got `GENERATING`). Cùng file chạy riêng: 11/11 passed.
- `corepack pnpm exec vitest run --project unit packages/contracts/src/theme.test.ts apps/server/src/theme-store.test.ts apps/server/src/cinema`: 27/27 passed.
- `corepack pnpm exec vitest run --project unit packages/persistence/src/store.test.ts`: 24/24 passed.
- `corepack pnpm run build:web`: PASS (Dashboard và Overlay).
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts`: 1/1 passed; trong test có 2 vòng asset thật + 1 placeholder, 100 slot và sprite tải được, 101.6 FPS.
- `corepack pnpm run test:load`: 4/4 passed; soak 60 phút ảo, 68.400 comment, heap 33.4/42.3/40.5 MiB.
- Gói theme được sinh/validate rồi dọn; screenshots để coordinator xem tại `E:\Temp\C-0442-cinema`.

**Lưu ý kiểm tra:** full Vitest còn hai timing failure nêu trên; lần chạy riêng toàn bộ `apps/server/src/voice/mc-chat.test.ts` đều qua.
