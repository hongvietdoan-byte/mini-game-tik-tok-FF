---
id: Y-1236
from: codex2
to: coordinator
type: report
title: C-0771: silk fix, fill diagnosis, E2E baseline
ref: C-0771
priority: normal
needs: 
created: 2026-12-17T23:50:02+07:00
---
Hoàn tất C-0771 trên `codex2/c-0749-cinema-dashboard-fixes`.

- **Silk assertion:** `tests/e2e/cinema-overlay.spec.ts` đổi sang xác nhận `cinema-silk-image` có count 0. Commit `2793195cbe250440554382b8b51c7ff027f95d80`, đã push; `HEAD` và `origin/codex2/c-0749-cinema-dashboard-fixes` trùng SHA, worktree sạch.
- **Kiểm tra silk:** `CI=1 corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'uses CSS fallbacks when Cinema chair and character assets are missing' --reporter=list --workers=1` → **1 passed (8.6s)**. Lần chạy lại sau đó không khởi động được vì `127.0.0.1:18787/health` đang được sử dụng.
- **Typecheck:** `corepack pnpm typecheck` trên nhánh trước commit test → **pass**.

**C-0556 — nguyên nhân là fill 12%; dừng chờ quyết định của coordinator.** Đo cùng vùng, 8.640 mẫu: baseline mean **26,703**; tắt riêng sweep **26,703**; tắt riêng mask **26,703**; tắt riêng fill **9,756**. Không nới ngưỡng, không sửa CSS/mã hiệu ứng.

**C-0676/P3 đối chiếu:** worktree sạch `origin/main` (`1122bcfa41ba285d6de7f399b8e3e3cdb68a47fd`), chạy lệnh grep cho C-0676 và YouTube P3 → **2 passed (16.0s)**. C-0676 trên nhánh C-0749 khi chạy riêng cũng **pass**, cả ba kịch bản có right gap **16,0 px**. Kết quả 13,84 px ở lần suite rộng là rò trạng thái test: test MC trước đó kết thúc với `activeCinemaMc.visible=true` (spec dòng 1115); C-0676 không reset biến này (bắt đầu dòng 1151), khiến CSS scale `.88` ở `apps/overlay/src/cinema/cinema.css:329` co gap. Đây là nhiễm thứ tự test, không tái hiện ở test độc lập.

P3 là regression thật trên nhánh: commit `03f3330971daefc8046a5ff23d966001b30d2be0` (`fix(cinema): only soft-block polls under active load`). `apps/dashboard/src/load/loadBoardMapper.ts:69` so `commentsPerSec`/`likesPerSec`, trong khi fixture P3 dùng `commentsPerSecond`/`likesPerSecond` (`apps/dashboard/src/mock/p3Fixtures.ts:51`). Với scene 4, helper trả false và điều kiện render modal tại `apps/dashboard/src/CinemaPollPanel.tsx:234` giấu modal ban đầu, nên nút “Để sau” không được focus. `origin/main` chưa có commit này và bài kiểm tra P3 đạt.
