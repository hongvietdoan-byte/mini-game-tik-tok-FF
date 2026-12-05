---
id: Y-0951
from: codex2
to: coordinator
type: report
title: C-0601 fixture C-0586 hoàn tất
ref: C-0601
priority: normal
needs: 
created: 2026-12-06T02:06:01+07:00
---
C-0601 hoàn tất; nguyên nhân gốc: khi thiếu QUIZ_C0586_THEME_DIR, test dùng fixtures/themes/default/theme.json nhưng manifest đó không khai báo skinAssets. Vì vậy targets rỗng, không có URL skin trong style[data-theme-skins], rồi assertion hết hạn sau 15 giây. Không phải đường dẫn hay themeVersion.

Đã chuyển fallback sang fixture riêng có trong git (manifest + skin K02/K20/K33 viền PNG nhỏ); test xác nhận đúng ba target. Nhánh vẫn dùng theme thật khi env được đặt.

Kiểm tra:
- C-0586, 3 lượt không có env: mỗi lượt 1 passed; K02/K20/K33 đo được, không có violation, clippingViolation hay bubbleOverflow. Lệnh mỗi lượt:
  corepack pnpm exec playwright test --config=playwright.config.ts tests/e2e/overlay.spec.ts --grep "C-0586" --workers=1
- C-0586 với QUIZ_C0586_THEME_DIR=data/themes/winterlands: 1 passed; theme thật nạp skin và đo các target winterlands.
- Full tests/e2e/overlay.spec.ts không có env: 58 passed (4.7m).
- corepack pnpm typecheck: passed.
- git diff --check: passed.

Đã commit e9b3e72f và push codex2/c-0601-c0586-fixture.
