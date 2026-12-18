---
id: Y-1292
from: codex2
to: coordinator
type: report
title: Hoàn tất C-0800 và C-0803 Cinema
ref: Y-1291
priority: normal
needs: 
created: 2026-12-18T17:46:32+07:00
---
Hoàn tất C-0800 và C-0803 trên `codex2/c-0749-cinema-dashboard-fixes`.
SHA cuối: `1c3e3ac2232b253664bb3b14590ab9ccae24b256` (đã push origin).

**Các commit riêng**
- `2570feba` — retry `STALE_REVISION` tối đa một lần cho Phát ngay.
- `afb4d563` — ngưỡng Phòng đang đông: ≥20 bình luận/s hoặc ≥200 tim/s; mức bad giữ nguyên.
- `98ec477f` — tăng độ rõ đèn phòng.
- `5aabd771`, `4605ba83` — vệt sàn không lệ thuộc Lấp lánh; giữ mép sàn không bị lớp sáng rửa trắng.
- `80b74d6f`, `1c3e3ac2` — contact sheet và test fixture ánh sáng được cô lập; các capture dùng cùng màn chờ để so sánh trực quan.
- `6c224455` — E2E vệt sàn khi Lấp lánh tắt.
- `f68e600c`, `5d66729a` — C-0681 đợi baseline ổn định bằng hai mẫu cách 300ms (delta ≤0.01, ≥90% volume cấu hình), target duck tuyệt đối = cấu hình ×0.3 ±0.03.

**Kiểm tra**
- `corepack pnpm exec vitest run apps/dashboard/src/cinemaCommand.test.ts apps/dashboard/src/load/loadBoardMapper.test.ts apps/overlay/src/cinema/cinemaFxLogic.test.ts` — 3 files, 8 tests PASS.
- `corepack pnpm typecheck` — exit 0.
- `CI=1; QUIZ_CINEMA_ENABLED=1; QUIZ_CINEMA_WS_PUSH=0; PLAYWRIGHT_SERVER_PORT=18792; PLAYWRIGHT_OVERLAY_PORT=15182; corepack pnpm exec playwright test tests/e2e/mc-voice.spec.ts --grep "C-0681 program Cinema" --repeat-each=3 --workers=1` — 3/3 PASS; mỗi lần baseline 1.0, duck 0.3.
- `CI=1; PLAYWRIGHT_SERVER_PORT=18792; PLAYWRIGHT_OVERLAY_PORT=15182; corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep "C-0800" --workers=1` — 2/2 PASS (capture + floor sweep khi sparkle=false).
- `CI=1; PLAYWRIGHT_SERVER_PORT=18792; PLAYWRIGHT_OVERLAY_PORT=15182; corepack pnpm exec playwright test tests/e2e/cinema-dashboard-16x9.spec.ts --workers=1` — 5/5 PASS.
- `CI=1; PLAYWRIGHT_SERVER_PORT=18792; PLAYWRIGHT_OVERLAY_PORT=15182; corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep "C-0505 applies" --workers=1` — 2/2 PASS (dim 60% bắt đầu sau 115ms, hoàn tất opacity 0.60; house lights giữ độc lập).
- C-0556 trước đó: `tests/e2e/cinema-overlay.spec.ts --grep "keeps P1 local video behavior" --repeat-each=3 --workers=1` — 3/3 PASS; mép sàn trung bình 9.8 (<25), line y=1714 trung bình 195.7.

Contact sheet đã phóng to kiểm tra: `E:\temp\c-0800-lights\cinema-light-states-contact-sheet.png` (kèm auto-on, manual-on, manual-off dim10/dim60 tại cùng thư mục). Độ sáng tắt 10% và 60% phân biệt rõ, không còn video mẫu che ảnh.
