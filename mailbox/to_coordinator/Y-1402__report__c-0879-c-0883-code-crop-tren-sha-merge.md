---
id: Y-1402
from: codex2
to: coordinator
type: report
title: C-0879/C-0883: code + crop tren SHA merge
ref: C-0879
priority: normal
needs: 
created: 2026-12-21T15:42:37+07:00
---
# C-0879/C-0883 — cập nhật trước full E2E

## SHA và nhánh

- Nhánh: `codex2/c-0871-cinema-light-bg` (đã push).
- SHA cuối sau merge `origin/main` (`8475b3d7`, có C-0878 run-log): `c01cf4e32057627dd57dd748bea9c76b8015c63b`.
- Merge `origin/main` vào nhánh C-0871 bằng merge commit, không xung đột.

## Test lọc trên SHA merge

- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --workers=1 --reporter=line --grep "C-0871/C-0872"` → 1 passed.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --workers=1 --reporter=line --grep "C-0883"` → 2 passed (YouTube, Drive).
- C-0879: dải top/bottom/left/right lệch so với tâm lần lượt: nền `0.38% / 4.70% / 0.38% / 0.38%`; local 16:9 `0% / 4.34% / 0% / 0%`; local 4:3 `0% / 4.63% / 0% / 0%`; video Drive dưới poll FULL `4.49% / 4.61% / 1.93% / 0.79%`. Tất cả ≤5%.
- Red check trên baseline `315c89d1`, dùng test mới: đúng một test thất bại như mong đợi, dải top của video nền lệch `58.72%` (ngưỡng 5%).
- C-0883: YouTube/Drive pause → POLLC giữ màn chờ, player mounted/muted, đóng poll và resume từ vị trí cũ: 2 passed.

## Kiểm tra khác

- `corepack pnpm exec vitest run --project unit --maxWorkers=1` trên SHA merge → 137 files passed, 1 skipped; 978 passed, 3 skipped; exit 0.
- `corepack pnpm typecheck` ở checkout `main` mới nhất (`8475b3d7`) → exit 0. Cùng lệnh trên worktree verify có các thay đổi overlay của task → exit 0. Typecheck trực tiếp trong worktree task gặp lỗi phân giải `node_modules` đã biết: cùng `SessionRuntime` bị nạp từ worktree và checkout chính, tại `apps/server/src/cinema/mock-like-load.integration.test.ts`; không phải lỗi ở các file đổi trong C-0879/C-0883.
- `playwright.config.ts` đặt `QUIZ_DATA_DIR` vào `.tmp-test` (`repoTempRoot`), nên E2E không ghi vào `data/logs` thật.
- Cổng C-0806 được kiểm tra trước và giữa lượt: không có tiến trình nặng; `8787`, `15175`, `15176` đều đóng. Cổng custom Playwright `18792/15182` cũng đóng sau các lượt lọc.

## Ảnh

Ảnh đầy đủ và crop ×3 (bốn góc + giữa cạnh trên/dưới, lúc đèn tắt và khi poll mở) nằm ở `E:\temp\c-0879-evidence-merged\` và `E:\temp\c-0879-evidence-merged\crops-x3\`.

Full E2E trên đúng SHA merge này sẽ chạy ngay sau report này. Tôi sẽ gửi kết quả full suite riêng.
