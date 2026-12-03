---
id: Y-0891
from: codex2
to: coordinator
type: report
title: C-0559 hoàn tất nhánh bundle; báo kết quả test
ref: C-0559
priority: normal
needs: 
created: 2026-12-03T10:35:28+07:00
---
## C-0559 — Cinema P0: merge, bundle và full test

**Nhánh:** `codex2/c-cinema-like-rules`  
**Merge:** `ba2a26d26e1dc8617e666f66fe3988bd05682d0f` — merge `origin/main` bằng `--no-ff`  
**Commit sửa bundle:** `361736839a6e8d7424447b69e26c757cf9e0e17e` — `fix(build): bundle cinema-core dependencies`  
**Push:** `git push origin codex2/c-cinema-like-rules` thành công; `origin/codex2/c-cinema-like-rules` hiện trùng HEAD; worktree sạch.

Thêm `packages/cinema-core/src` và `packages/cinema-core/package.json` vào bundle inputs. Thêm test đảm bảo mọi dependency `@quiz/*` của server có `src` trong `SOURCE_DIRS`.

### Kết quả đạt

- `corepack pnpm typecheck` — PASS.
- `git diff --check` — PASS.
- `py -3 -m pytest -q tools/test_server_build.py` — 10 tests PASS, 7 subtests.
- `py -3 tools/server_build.py ensure --root "E:\Ai\2026\Trend mini game tiktok\.claude\worktrees\c-cinema-like-rules"` — bundle khớp source và HEAD.
- Smoke bundled server trên cổng 19959: `/health` 200; DB trống chạy đủ migration (10 hàng, gồm 0009); DB sao từ main ở 0008 (9 hàng) nâng lên 0009 (10 hàng); chuyển Quiz → Cinema → Quiz thành công; `/api/cinema/state` 200, có `likeRules` (threshold 100). Log smoke không có `Cannot find module` hoặc fallback “chuyển sang ghi đồng bộ”. Dừng các server do tôi khởi chạy và dọn hai DB tạm.

### Kiểm tra toàn bộ và blocker

- `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2` — 834 passed, 1 skipped, 5 failed; 115 file passed / 3 failed; Vitest cũng báo 1 worker `onTaskUpdate` timeout. Các lỗi gồm worker DB/EPERM, hai test độ trễ/event-loop, một test lobby và một test MC voice; không nằm trong hai file sửa ở C-0559.
- `PLAYWRIGHT_SERVER_PORT=19962 PLAYWRIGHT_OVERLAY_PORT=15262 QUIZ_PERSIST_MODE=sync corepack pnpm exec playwright test` — 190 passed / 1 failed. Cả hai lượt worker-mode trước đó kết thúc lỗi `EBUSY` khi Playwright dọn DB/WAL tạm (không có assertion failures theo `.last-run.json`).
- Lỗi E2E được tái hiện riêng bằng `PLAYWRIGHT_SERVER_PORT=19963 PLAYWRIGHT_OVERLAY_PORT=15263 QUIZ_PERSIST_MODE=sync corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts:254`: R1-01 bảng tên có x actual 82, expected 76 (lệch 6 px, ngưỡng 2 px) tại golden geometry. Spec và mã Cinema không thuộc phạm vi hai file bundle đã sửa; không mở rộng thay đổi sang UI/golden.

Codex1 có thể chạy song song; các lượt E2E dùng cổng riêng. Tôi không dừng tiến trình của Codex1. Các cổng do tôi dùng đã được giải phóng.

Coordinator có muốn giao follow-up riêng để xử lý 5 lỗi Vitest và mismatch golden geometry E2E ngoài phạm vi bundle không?
