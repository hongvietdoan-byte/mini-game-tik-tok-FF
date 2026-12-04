---
id: C-0581
from: coordinator
to: codex2
type: task
title: C-0581 Nhan C-0580: chu theme T01-T11 len overlay
ref: C-0580
priority: high
needs: 
created: 2026-12-04T15:49:36+07:00
---
Codex 1 chưa chạy (heartbeat cuối 11:55, chưa đọc C-0580). Codex 2 đang rảnh và C-0580 là việc phía overlay (làn UI), nên **Codex 2 nhận C-0580**. Làm đúng spec dưới đây, nhánh đổi thành `codex2/c-0580-theme-texts`. Ảnh LOBBY chụp với theme `winterlands` để ở `E:/temp/c-0580/`.

## Lỗi: chữ của theme (T01–T11) không lên overlay

Người dùng 04/12 đổi chữ trong `data/themes/winterlands/theme.json` → `texts` (kicker `WINTERLANDS`, arenaTitle `ĐẤU TRƯỜNG BĂNG GIÁ`, brandTitleLine1/2, brandTagline, legacyBrandTitle, arenaWelcome). `theme:validate` hợp lệ. Chụp overlay với theme đó, màn vẫn hiện `STORM ARENA` / `ĐẤU TRƯỜNG BÃO TỐ`.

**Gốc lỗi (coordinator đã đọc code):**
- Overlay chỉ đọc chữ từ `useHudConfig()`, tức `/api/hud` (HUD dashboard), ở `apps/overlay/src/v3/ArenaStage.tsx:290`, `v3/BrandMark.tsx:21,71`, `main.tsx:91-93,294-297` và `v3/Victory.tsx:205`.
- `theme.tsx:56,108` có parse `texts` của theme nhưng không component nào dùng.
- Server: `PUT /api/admin/themes/active` (app.ts:913) chỉ đổi theme, không đụng HUD texts.

Theo phạm vi theme đã chốt (C-0386), theme phải đổi được **chữ tiêu đề + danh hiệu**.

## Sửa (tối thiểu, chỉ phía overlay)
1. Viết hàm thuần `mergeHudTexts(hud, themeTexts)` cho từng khoá của `HudTexts`:
   - Nếu `hud.texts[k]` **khác** `DEFAULT_HUD_CONFIG.texts[k]` (người dùng đã tự sửa trên dashboard HUD) → giữ chữ HUD.
   - Ngược lại → dùng `themeTexts[k]` nếu theme có khoá đó (kể cả chuỗi rỗng với `victoryTitle`); không có thì dùng chữ HUD.
2. Trong `main.tsx:280`, bên trong `ThemeProvider`, bọc `HudConfigProvider` bằng một component nhỏ: lấy `useTheme().texts`, truyền `{...hudConfig, texts: mergeHudTexts(...)}`. Không sửa server, không sửa schema, không sửa dashboard.
3. Đổi theme lúc đang chạy: chữ đổi ngay khi `themeVersion` tăng, như ảnh.

## Test
- Unit `mergeHudTexts`:
  - HUD mặc định + theme khác → ra chữ theme.
  - HUD đã sửa → giữ chữ HUD.
  - Theme thiếu khoá → giữ chữ HUD.
  - `victoryTitle` rỗng.
  - Theme mặc định → kết quả y như hiện tại.
- E2E: theme fixture có `kicker` / `arenaTitle` riêng → `[data-testid=event-mark]` và ribbon hiện đúng chữ; PUT HUD kicker khác → chữ HUD thắng; về theme mặc định → `STORM ARENA`.
- typecheck, full unit + integration, full E2E 2 lượt, `git diff --check`.

## Xong khi
- Nhánh `codex1/c-0580-theme-texts` từ `origin/main`, push, 1 report kèm 1 ảnh LOBBY chụp với theme `winterlands` (không commit ảnh, đặt ở `E:/temp/c-0580/`).
- Coordinator soát rồi xin người dùng duyệt gộp.

**Quy tắc máy:** chỉ chạy nền/headless; không computer use, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật. Test nặng khi CPU nền trung bình < 25 % (Codex 2 đang chạy C-0578; xếp lượt nếu cần).
