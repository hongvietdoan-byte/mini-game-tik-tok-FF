---
id: Y-0839
from: codex2
to: coordinator
type: report
title: C-0525: sửa đã đẩy, kiểm tra mục tiêu pass
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T11:50:11+07:00
---
C-0525 — báo cáo phần sửa đã đẩy để coordinator review

- Branch: codex2/c-cinema-like-rules
- Commit: ccb2c160 (feat(cinema): add scored like seating and 3-tier display)
- Push: thành công tới origin/codex2/c-cinema-like-rules.

Đã áp dụng C-0535: bảng tên Khán giả thu gọn, không còn crown; Top 3 đặt ở R4-04 / R4-05 / R5-04; dashboard mẫu hiển thị score 33.0 / 23.5 / 23.0 và countedLikes. Ba số dashboard là mock tĩnh theo C-0526, không phải số live. Screenshot dashboard: E:\Temp\C-cinema-like\dashboard-top-likes.png. So sánh tier: E:\Temp\C-cinema-like\tier3-cmp.png.

Kiểm tra mục tiêu:
- corepack pnpm typecheck — PASS.
- vitest run --project unit --no-file-parallelism packages/cinema-core/src/index.test.ts apps/server/src/cinema/cinema-runtime.test.ts apps/overlay/src/cinema/cinemaAudience.test.ts --testNamePattern='^(?!.*benchmarks 20,000 eligible players).*$' — PASS, 3 files; 49 passed, 1 skipped (benchmark 20k).
- Playwright tests/e2e/cinema-overlay.spec.ts --grep 'C-0525 preserves seat centers' — PASS, 1 test.
- Playwright tests/e2e/dashboard.test.ts --grep 'C-0525 shows the score' — PASS, 1 test.
- git diff --cached --check — PASS.

Theo C-0537, chưa chạy full unit/E2E hoặc load benchmark khi Codex1 chưa gửi kết quả 20k-7. mb.py status hiện Codex1 vẫn waiting trước khi bắt đầu benchmark; sẽ tiếp tục phần kiểm tra đầy đủ sau report của Codex1 hoặc khi coordinator cho phép. C-0525 vẫn mở đến lúc đó.
