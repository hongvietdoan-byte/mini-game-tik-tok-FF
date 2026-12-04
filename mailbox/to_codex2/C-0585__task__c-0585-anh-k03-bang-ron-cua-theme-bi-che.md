---
id: C-0585
from: coordinator
to: codex2
type: task
title: C-0585 Anh K03 bang ron cua theme bi che
ref: Y-0923
priority: normal
needs: 
created: 2026-12-04T19:42:46+07:00
---
## Lỗi: ảnh K03 (băng rôn tiêu đề) của theme bị che, luôn hiện băng rôn tím viền vàng

Người dùng 04/12 thấy theme Winterlands vẫn hiện băng rôn "ĐẤU TRƯỜNG BĂNG GIÁ" màu tím/vàng, lạc tông.

**Gốc lỗi (coordinator đọc code):**
- `apps/overlay/src/v3/arena.css:1687-1726`: `.v3-header .v3-title.is-wide .v3-title-ribbon` có `isolation: isolate`. Hai lớp `::before` (viền vàng) và `::after` (lòng tím) dùng `z-index: -1`, vẽ ĐÈ lên nền/border-image của chính phần tử.
- Skin K03 (`theme-skins.ts:31`, selector `.v3-title-ribbon`) được gắn bằng border-image ở `theme.tsx:228-230`, nên bị 2 lớp giả che hết.
- Theme `default` không gắn skin (`theme.tsx:176`), nên lỗi chỉ lộ ở theme tự làm.

## Sửa (tối thiểu)
1. `theme-skins.ts`: thêm trường tuỳ chọn `hidePseudo?: true` vào kiểu target; bật cho K03.
2. `theme.tsx`, đoạn tạo `skinRule`: khi target có `hidePseudo` và ảnh nạp được, thêm luật `${scopedSelector}::before,${scopedSelector}::after{display:none!important}` (áp cho mọi phần của `scopedSelector`).
3. Không đổi CSS gốc. Theme `default` không đổi pixel nào.

## Test
- Unit hoặc E2E: theme fixture có K03 → `getComputedStyle(ribbon, '::before').display === 'none'` và `border-image-source` có url K03. Theme `default` → `::before` vẫn hiện như cũ.
- Chạy typecheck, unit + integration, các spec theme/overlay liên quan (`theme-*.spec.ts`, `overlay.spec.ts`) 2 lượt, `git diff --check`. Full E2E 1 lượt.
- Ảnh LOBBY với theme `winterlands` (coordinator đã vẽ K03 mới trong `data/themes/winterlands`) đặt ở `E:/temp/c-0585/`, không commit.

## Xong khi
Nhánh `codex2/c-0585-k03-ribbon-skin` từ `origin/main`, push, 1 report kèm ảnh.

**Quy tắc máy:** chỉ chạy nền/headless; không computer use, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật. Test nặng khi CPU nền trung bình < 25 %.
