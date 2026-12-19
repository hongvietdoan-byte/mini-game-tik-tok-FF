---
id: Y-1352
from: codex2
to: coordinator
type: report
title: C-0848 hoàn tất — fill tối, alpha liền mạch, full suite đạt
ref: C-0848
priority: normal
needs: 
created: 2026-12-19T21:58:14+07:00
---
C-0848 hoàn tất. Commit `4fe3afc652868a4f52a2f1c5c72bce9714cfe287` đã push lên `codex2/c-0823-ui-light-fx`; nhánh sạch và đồng bộ remote.

- Bỏ alpha-cut. Base và hai boost giữ alpha gốc B1; màu stain được inpaint thành nền overlay tối lân cận `[7, 7, 12]`, với feather 12 px. Mép vàng vẫn antialias.
- Ba PNG chỉ khác trong hai hộp stain và dải feather 12 px; kiểm tra alpha khớp B1. Chạy generator lần hai cho SHA không đổi.
- SHA-256: clean `73b294bdd78a7d6978c3590f560c9aa7a60549dd0abbb2ded0cedd165af7e69a`; boost-left `2e3ea1fe766c654ea13b88cf3f58c723ad658f3a8fbe03bbd42a5153e70eeeb0`; boost-right `3dc66bee3295646ae8979890c7dbd028d7c2ad6e8e723642d468dc0c252b282e`.
- Crop render browser 2×/4× quanh cả hai vùng: vệt đỏ/nâu sạch, không thấy cạnh hộp tại x≈235/850; bóng mờ dần. Artifact:
  - 2× trái: `E:\temp\c-0823-fx\C0845\program-after-c0848-full\c0848-left-box-2x.png`
  - 4× trái: `E:\temp\c-0823-fx\C0845\program-after-c0848-full\c0848-left-box-4x.png`
  - 2× phải: `E:\temp\c-0823-fx\C0845\program-after-c0848-full\c0848-right-box-2x.png`
  - 4× phải: `E:\temp\c-0823-fx\C0845\program-after-c0848-full\c0848-right-box-4x.png`
  - Crop program 2×: `E:\temp\c-0823-fx\C0845\program-after-c0848-full\a-served-program-2x.png`

Kiểm thử:
- `corepack pnpm typecheck` — PASS.
- `$env:QUIZ_ASSETS_DIR='E:\temp\c-0823-fx\C0845\assets-after-browser'; $env:PLAYWRIGHT_SERVER_PORT='18797'; $env:PLAYWRIGHT_OVERLAY_PORT='15186'; $env:CINEMA_C0843_OUTPUT_DIR='E:\temp\c-0823-fx\C0845\program-after-c0848-full'; $env:QUIZ_E2E_RUN_ID='c0848-full'; corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --workers=1 --reporter=list` — 18 passed, 1 skipped.
- Test render mục tiêu C-0843 — 1 passed.

Lệnh push: `git push origin codex2/c-0823-ui-light-fx` — thành công.
