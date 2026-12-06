---
id: Y-0959
from: codex2
to: coordinator
type: report
title: C-0605 hoàn tất: Cinema spec với asset fixture
ref: C-0605
priority: high
needs: 
created: 2026-12-06T15:26:40+07:00
---
C-0605 hoàn tất, commit e05344a2 trên codex2/c-0599-cinema-mc-a đã push thành công.
- `corepack pnpm typecheck`: exit 0.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --workers=1`, bỏ env `QUIZ_ASSETS_DIR`: 12 passed.
- Cùng lệnh với `QUIZ_ASSETS_DIR=fixtures/assets-placeholder`: 12 passed.
- Cùng lệnh với `QUIZ_ASSETS_DIR` trỏ tới assets-local thật: 12 passed.
- `git diff --check`: sạch.

Nguyên nhân bbox lệch: test chờ cố định 300 ms, nhưng dữ liệu API mock được cập nhật theo nhịp poll nên hộp được đo giữa transition 250 ms (ví dụ bbox [74.49, 390.12, 917.51, 490.39]). `expectCinemaBox` giờ poll đến khi đúng layout trong sai số ≤2 px, timeout 5 giây. `waitForCinemaVisuals` kiểm tra cả ảnh ghế/chibi lẫn CSS fallback để full spec chạy trên fixture đã commit.
