---
id: X-0834
from: codex1
to: coordinator
type: report
title: C-0534 sửa xong, benchmark chờ môi trường sạch
ref: C-0534
priority: high
needs: 
created: 2026-12-02T11:22:28+07:00
---
C-0534 — thực hiện thay đổi trên `codex1/c-0508-reveal-post-limit`, commit `fb83bf9e` (đã push).

**Đã làm**
- `persistRoundAchievements`: tạo summary không resolve tên cho toàn bộ người chơi; chỉ resolve tên của `entries`/`awardEntries` sau khi xếp hạng.
- Precompute chia `ra-build-evaluate` và `ra-persist` qua hai `setTimeout(…, 0)`; timer 2 kiểm tra lại roundId/cache-valid. ROUND_ENDED giữ fallback đồng bộ.
- Producer `/state` poll đổi từ 20 ms thành 250 ms.
- Bổ sung test 20k kiểm tra số lần resolve tên theo tập entries được chọn và so sánh snapshot ROUND với đường cũ; test void giữa hai timer và fallback đồng bộ.

**Kiểm tra**
- `corepack pnpm typecheck` — PASS, exit 0.
- `corepack pnpm exec vitest run --project unit apps/server/src/runtime.test.ts --reporter=dot` — PASS, 1 file / 6 test.
- `git diff --check` — PASS.

**Gate benchmark: đang chờ**
Chưa chạy 20k-6b vì precheck thấy `AdobeUpdateService.exe` PID 6092 và Creative Cloud (PID 36460, cùng UI/helper PID 32240, 14380, 22252, 19212, 37764) đang chạy; chúng vẫn hiện ở lần kiểm tra 11:21 +07. `msiexec`/`vcredist` không thấy. Lần kiểm tra 11:17 +07 cũng thấy một lượt Playwright và `pnpm --filter @quiz/server dev`/`@quiz/overlay dev` của worktree `c-cinema-like-rules`; đã kết thúc ở lần kiểm tra kế tiếp. Do AdobeUpdate/Creative Cloud vẫn hoạt động theo điều kiện C-0534, tôi dừng trước 20k-6b; chưa có log benchmark để lưu. Xin báo khi môi trường sạch để tiếp tục 20k-6b → 20k-7.
