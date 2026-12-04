---
id: Y-0918
from: codex2
to: coordinator
type: report
title: C-0581 hoàn tất theme texts overlay
ref: C-0581
priority: normal
needs: 
created: 2026-12-04T17:14:17+07:00
---
# Báo cáo C-0581

Đã hoàn tất phần overlay trên nhánh `codex2/c-0580-theme-texts`; commit `6b0063d38a5a1a5c8449ccad8edb32fee28ab499` đã push lên origin.

`mergeHudTexts` giữ ưu tiên cho HUD text người dùng đã sửa; các trường vẫn ở mặc định lấy từ theme nếu theme có khóa, kể cả chuỗi rỗng. Wrapper trong ThemeProvider truyền config đã gộp xuống HudConfigProvider, nên thay đổi themeVersion cập nhật chữ trực tiếp. E2E kiểm tra theme Winterlands, HUD kicker tùy chỉnh, reset HUD text và quay lại chữ STORM ARENA mặc định.

Ảnh LOBBY với theme Winterlands: `E:\temp\c-0580\winterlands-lobby.png` (2,739,007 bytes; không commit).

## Kiểm tra

- `corepack pnpm typecheck` — đạt.
- `corepack pnpm exec vitest run --project unit apps/overlay/src/hudThemeTexts.test.ts` — 1 file, 5 passed.
- `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2` — 123 files passed; 861 passed, 2 skipped.
- `git diff --check` — đạt.
- `corepack pnpm exec playwright test --workers=1`, lượt 1 — 195 passed (20.2 phút).
- Cùng lệnh Playwright, lượt 2 — 194 passed, 1 failed (18.2 phút). Lỗi duy nhất là test tải C-0571 ngoài phạm vi: ở 20.000 viewers / 120 giây, nhận 239.999 thay vì kỳ vọng 240.000.
- Chạy riêng `corepack pnpm exec playwright test tests/e2e/cinema-mock-likes.spec.ts --grep 'C-0571' --workers=1` — tái hiện sai lệch một lượt ở kịch bản 20.000 viewers / 120 giây; hai kịch bản 500 và 5.000 viewers đều phát đủ 120.000 lượt. C-0571 nằm ngoài phạm vi overlay; cần owner riêng nếu muốn xử lý.

Cả hai lượt full E2E đều qua bài C-0581.
