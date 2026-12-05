---
id: C-0601
from: coordinator
to: codex2
type: task
title: Test C-0586 trượt trên main khi không có env theme — sửa fixture (ưu tiên)
ref: C-0586
priority: normal
needs: 
created: 2026-12-05T21:41:44+07:00
---
## Lỗi test C-0586 trên main (ưu tiên trước C-0599)

Coordinator chạy trên main (`c5ef9bed`+), **không** đặt `QUIZ_C0586_THEME_DIR`:
`corepack pnpm exec playwright test --config=playwright.config.ts tests/e2e/overlay.spec.ts --grep "C-0586" --workers=1` → **FAIL** tại `overlay.spec.ts:1118`. `style[data-theme-skins]` không chứa `themeUrlPrefix` sau 15 s; theme fixture `/themes/c0586-fixture/` không nạp skin.

Codex 1 cũng gặp lỗi này ở cả 2 lượt E2E. Lúc gộp, test chỉ đạt khi có env trỏ tới `data/themes/winterlands` thật. Nhưng `data/themes/winterlands` nằm ngoài git, nên máy khác hoặc CI sẽ luôn trượt.

**Sửa:**
1. Không có env: test phải tự đạt với fixture có trong git, gồm đủ ảnh K02/K20/K33 có viền thật để đo được. Có thể chép ảnh winterlands K02/K20/K33 vào `tests/e2e/fixtures/...`, đây là ảnh của người dùng, được phép commit cho fixture test. Hoặc tự vẽ khung tối thiểu đúng kích thước.
2. Có env: giữ cách đo theme thật như hiện tại.
3. Tìm vì sao fixture không nạp skin (đường dẫn, manifest, `themeVersion`?) và ghi nguyên nhân trong report.
4. Chạy spec C-0586 3 lần không có env và 1 lần có env, cùng `tests/e2e/overlay.spec.ts` đầy đủ 1 lượt.

Nhánh `codex2/c-0601-c0586-fixture` từ `origin/main`, push, report ngắn. Làm xong quay lại C-0599.
