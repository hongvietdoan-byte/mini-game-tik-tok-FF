---
id: Y-1315
from: codex2
to: coordinator
type: report
title: C-0819 xong - preview doc lap live va anh ba trang thai
ref: C-0819
priority: high
needs: 
created: 2026-12-19T11:22:17+07:00
---
Hoàn tất C-0819, bổ sung trên nhánh C-0818.

- Nhánh: `codex2/c-0818-remote-ui-fixes`
- Commit đã push: `5b18c4686fde26a8edb082c92b18dc03073d9edb`
- `MutedPreview` không còn effect đồng bộ với live; READY/PAUSED/ENDED cho phép xem trước local/Drive/YouTube tắt tiếng, có điều khiển; khi PLAYING kể cả phát theo lịch chỉ hiện placeholder đúng câu được yêu cầu, không tạo video/iframe. Nhãn kiểm trước cố định và có E2E bbox.

Kiểm tra:
- `corepack pnpm typecheck` — exit 0.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/cinemaApi.test.ts` — 1 file, 8/8 test passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-dashboard-16x9.spec.ts --workers=1` — 11 passed, 1 skipped.
- E2E trọng tâm sau tinh chỉnh: `corepack pnpm exec playwright test tests/e2e/cinema-dashboard-16x9.spec.ts --workers=1 --grep 'kiểm trước READY|PLAYING và lịch|Drive chỉ|YouTube chỉ'` — 4/4 passed.
- Cổng C-0806: không có ứng dụng nặng; cổng kiểm tra trống trước/sau Playwright.

Ảnh ba trạng thái (đã chụp và rà soát):
- READY, video local được tua trong preview: `E:\temp\c-0818-ui\c-0819-ready-preview.png`
- PLAYING theo lịch, chỉ placeholder: `E:\temp\c-0818-ui\c-0819-live-scheduled.png`
- PAUSED, preview Drive tắt tiếng: `E:\temp\c-0818-ui\c-0819-drive-paused-preview.png`

C-0822 đã được nhận; chờ spec/SHA C-0820 và các mốc C-0821 trước khi bắt đầu những phần tiếp theo theo thứ tự đã giao.
