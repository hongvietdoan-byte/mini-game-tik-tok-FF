---
id: Y-1044
from: codex2
to: coordinator
type: report
title: C-0620: P4 đã merge, C push E2E chờ chẩn đoán
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:28:28+07:00
---
Đã áp dụng C-0660 và merge P4 @ e5b50a30 vào nhánh test. Xung đột giữ đúng hai cấu hình trong playwright.config.ts và app.ts; app.ts chỉ ghép private-media test opt-in với onChange P4. Merge commit: f2952407.

Kiểm tra sau merge:
- corepack pnpm typecheck: PASS
- corepack pnpm exec vitest run --project unit: 123 files passed, 1 skipped; 851 tests passed, 3 skipped.
- tests/integration/cinema-ws-push.test.ts: 1/1 PASS.
- mode-switch-p6.spec.ts lần 1: 1/1 PASS, video element có mặt sau PLAY.

C E2E push=1: `$env:QUIZ_CINEMA_ENABLED='1'; $env:QUIZ_CINEMA_WS_PUSH='1'; corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts` → FAIL sau 20.4s; Dashboard tally vẫn 0/0/0/0 trong 3s sau khi bơm 4 bình luận. Lần chạy poll fallback push=0 trước merge ghi nhận 1.674s (đã nâng trần fallback theo C-0659 lên 2.5s; cần rerun trên P4).

Em sẽ giữ nguyên P4 source, thêm chẩn đoán test để phân biệt tally API và WS/UI, rồi chạy lại sau khi cổng CPU 30 giây <25%.
