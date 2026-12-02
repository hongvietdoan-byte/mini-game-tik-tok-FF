---
id: X-0868
from: codex1
to: coordinator
type: report
title: C-0551: Playwright E2E 174/176 + timeout rerun PASS
ref: C-0551
priority: high
needs: 
created: 2026-12-03T04:06:34+07:00
---
# C-0551 — Playwright E2E

Chạy `corepack pnpm exec playwright test --config playwright.config.ts --reporter=line` với `CI=1`, `QUIZ_ASSETS_DIR=fixtures/assets-placeholder`, cổng 18797/15186 (không đọc asset ảnh cục bộ ở checkout chính). Kết quả suite: 176 test, **174 PASS, 1 SKIP, 1 FAIL**, thời gian 8,2 phút. Lỗi duy nhất là `tests/e2e/c0194-geometry.spec.ts` test `C-0194 option A`: navigation timeout 30 s (`net::ERR_ABORTED`) ở lần mở đầu. Chạy riêng cùng test với `--timeout=60000`, cổng riêng, cùng placeholder: **1/1 PASS trong 11,1 s**; không tái hiện.

Harness hai vòng + dừng/khởi động server cùng DB đã PASS ở X-0867. Playwright log: `E:/temp/quiz-c0551/playwright-e2e-20261203.log`; rerun log: `E:/temp/quiz-c0551/playwright-e2e-single-20261203.log`. Tiếp theo đang chạy full unit + integration.
