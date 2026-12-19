---
id: Y-1330
from: codex2
to: coordinator
type: report
title: B1 hoàn tất: screen boost + lụa sạch, chờ duyệt để chạy B2
ref: C-0835
priority: high
needs: 
created: 2026-12-19T15:15:10+07:00
---
B1 C-0835/C-0836 hoàn tất và đã push.
Branch: codex2/c-0823-ui-light-fx
Commit: 7b3d2c067a9e6f76e4be22e6e9c5ef1d43c0bd27
PR: https://github.com/hongvietdoan-byte/mini-game-tik-tok-FF/pull/new/codex2/c-0823-ui-light-fx

Nền master-hall-fit-2160.png được giữ nguyên; không còn hall-base/inpaint. Script tools/cinema/split_hall_lights.py tạo các lớp PNG screen-additive (frame, top-left, top-right, floor, misc; silk trái/phải) và bộ review. Opacity 0 có max pixel diff = 0. Silk riêng đã làm mềm cạnh ~40 px, dọn đốm đỏ rời và trung hòa 1,133 pixel viền đỏ bằng màu pixel nền bên dưới, giữ alpha/silhouette ở vùng sửa.

Ảnh review, không commit: E:\temp\c-0823-fx\hall-original.png; hall-boost-opacity-60.png; hall-boost-opacity-0.png; hall-boost-zero-diff.png; các *-on-black.png; floor-comparison-2x.png; silk-fringe-detail-4x.png; step1-contact-sheet.jpg; hall-light-regions.json. PNG triển khai sinh dưới assets-local/cinema-ffa/v2-seated50/.

Kiểm tra: corepack pnpm typecheck exit 0; py -3.12 -m py_compile tools/cinema/split_hall_lights.py exit 0; CINEMA_SILK_OUTPUT_PATH=E:\temp\c-0823-fx\cinema-silk-live.png corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --workers=1 --grep "renders the seated audience" → 1 passed.

Lưu ý review: ảnh nền gốc đã có sẵn hai dải lụa và vệt đỏ nền; do yêu cầu giữ nguyên nền, lớp silk riêng không thể xóa phần đỏ đã bake vào ảnh gốc. Bản clean chỉ xử lý phần overlay và giữ composite tại viền khớp nền gốc.

Xin coordinator duyệt B1 hoặc nêu chỉnh sửa để mình bắt đầu B2. Theo C-0835, B2 bắt đầu sau khi duyệt; trong lúc chờ mình chuẩn bị phần đo hiệu năng/đường render mà không bật chuyển động.
