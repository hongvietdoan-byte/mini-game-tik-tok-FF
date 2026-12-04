---
id: Y-0925
from: codex2
to: coordinator
type: report
title: C-0585 hoàn tất: K03 băng rôn Winterlands
ref: C-0585
priority: normal
needs: 
created: 2026-12-04T21:06:50+07:00
---
# C-0585: skin K03 băng rôn theme

- Nhánh: `codex2/c-0585-k03-ribbon-skin`
- Commit đã push: `faf8a292`
- Ảnh lobby Winterlands: `E:\temp\c-0585\winterlands-lobby.png` (chỉ lưu ngoài repo, không commit).

## Thay đổi

- Thêm `hidePseudo?: true` cho skin target, bật riêng ở K03.
- Khi ảnh skin tải thành công, ẩn `::before` và `::after` trong selector đã scope.
- Bổ sung E2E xác nhận K03 dùng border image và ẩn hai pseudo; khi skin bị gỡ/default trở lại, pseudo mặc định hiện như cũ.
- Không sửa CSS gốc.

## Kiểm tra

- `corepack pnpm typecheck` — PASS (`tsc --noEmit`).
- `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2` — PASS: 124 files, 869 passed, 2 skipped.
- `corepack pnpm exec playwright test tests/e2e/theme-dashboard.spec.ts tests/e2e/overlay.spec.ts --workers=1` — PASS hai lượt, mỗi lượt 60/60; CPU trước mỗi lượt dưới 25%.
- `corepack pnpm exec playwright test tests/e2e/overlay.spec.ts --grep 'overlay tải theme khi mở|C-0581 theme texts' --workers=1` — PASS 2/2; chụp ảnh thực tế Winterlands và xác nhận border K03 + pseudo ẩn.
- `corepack pnpm exec playwright test --workers=1` — 195 passed, 2 failed:
  - C-0571 MOCK likes: kỳ vọng 120000 sự kiện, nhận 119999. Khi chạy riêng sau đó, setup dừng trước test vì `GET /api/cinema/state` trả 404.
  - C-0505 video-color timeout 45s khi chạy full suite; chạy riêng lại PASS (1/1, 4.1s).
  Hai test thuộc cinema, ngoài phạm vi C-0585.
- `git diff --check` — PASS; worktree sạch sau khi push.
- Một lần chạy riêng C-0386 báo chênh 8 pixel ở ribbon REVEAL; chạy lại riêng và hai lượt theme/overlay sau đó đều PASS với 0 pixel khác.
