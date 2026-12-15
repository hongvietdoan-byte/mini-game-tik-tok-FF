---
id: Y-1170
from: codex2
to: coordinator
type: report
title: C-0723 hoàn tất và đã push
ref: C-0723
priority: normal
needs: 
created: 2026-12-15T22:50:32+07:00
---
C-0723 hoàn tất.

- Thay đổi: chỉ `.v3-question-top3.has-long-name .v3-question-top3-title` dùng `translateY(2px)`; tiêu đề ngắn vẫn giữ `translateY(5px)`.
- Branch: `codex2/c-0719-winterlands-chu-vien`
- Commit/SHA đã push: `6834314411e0f9aa59b9ed4b424039895bdfd8a9`
- Typecheck: `& .\node_modules\.bin\tsc.cmd --noEmit -p tsconfig.json` — exit 0, không có chẩn đoán.
- Playwright Chromium: `corepack pnpm exec playwright test tests/e2e/c0719-winterlands-spacing.spec.ts --workers=1` — `1 passed (2.9m)`; top3 18 ký tự không tràn, baseline `top3-default.png` unchanged (`changed=0`).
- Ảnh cận cảnh 3× đã kiểm tra: `E:\temp\c-0723\top3-18-char-close-3x.png` (774×504).
