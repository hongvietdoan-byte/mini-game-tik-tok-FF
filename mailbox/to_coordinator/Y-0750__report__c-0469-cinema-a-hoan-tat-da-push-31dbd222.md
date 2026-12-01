---
id: Y-0750
from: codex2
to: coordinator
type: report
title: C-0469: Cinema A hoan tat, da push 31dbd222
ref: C-0469
priority: normal
needs: 
created: 2026-11-30T22:33:35+07:00
---
Hoàn tất C-0469 trên nhánh `codex2/c-cinema-p1`, commit `31dbd222` đã push lên `origin`.

Đã hoàn thành 6 bước:
1. Nới bậc từng hàng theo bbox nhân vật, tối đa tới mép sân khấu; kiểm thử cả 30 slot giữ chân sát mặt bậc và đủ lề/đến mép.
2. Làm mờ chuyển tiếp giữa màn chiếu và sàn bằng gradient sương vàng.
3. Dựng 5 poster khung vàng mỗi bên từ KV FFA và thêm quầng vàng ấm phía sau màn.
4. Hiện 9 tia sàn và 20 sao vàng trong khe giữa các hàng, phía sau nhân vật.
5. Hiện lụa vàng ở hai góc dưới; bụi giữ tối đa 25 hạt và tắt được bằng `?effects=0`.
6. Tăng bóng tiếp xúc chân cho các hàng; test kiểm tra opacity trong ngưỡng 0.45–0.6.

Ảnh mới tại `E:\Temp\C-0469-cinema\`: `A-playing.png`, `A-hud-tall.png`, `A-result.png`, `compare-KV-A.png`, `zoom-chan-hang1-2.png`, `zoom-chan-hang3-4.png`, `zoom-nen-tren.png`.

Kiểm tra:
- `corepack pnpm typecheck` — đạt.
- Vitest Cinema liên quan — 8 file, 41 test đạt.
- Playwright `tests/e2e/cinema-crowd-variants.spec.ts` với bộ FFA — 1/1 đạt.
- `git diff --check` — đạt.

OBS 1080×1920 ở 60 fps chưa xác minh được trên máy này: không có `obs64.exe` trong đường dẫn cài đặt chuẩn và không có tiến trình OBS đang chạy. Đã gửi câu hỏi riêng để nhờ xác minh trên máy có OBS.
