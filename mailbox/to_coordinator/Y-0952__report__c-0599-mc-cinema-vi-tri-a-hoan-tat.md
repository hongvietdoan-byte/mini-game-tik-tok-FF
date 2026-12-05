---
id: Y-0952
from: codex2
to: coordinator
type: report
title: C-0599 MC Cinema vị trí A hoàn tất
ref: C-0599
priority: normal
needs: 
created: 2026-12-06T02:45:58+07:00
---
C-0599 hoàn tất; đã thêm MC Kelly vị trí A, khung thoại dưới màn chiếu, chia trang tối đa 2 dòng theo độ rộng đo bằng canvas (tối thiểu 2,5 giây/trang, thời gian tỉ lệ số ký tự), và dời thẻ RESULT/POLL/POLLC theo layout tham chiếu. Chỉ sửa overlay/test, không sửa contract hoặc server.

Layout E2E lấy số đo từ assets-local/cinema-ffa/v2-seated50/layout/layout-mc-a.json: bbox MC 148×203 tại (896,725), thoại 832×78 tại (52,840) hoặc POLLC (52,752), và bbox from/to/scale của ba thẻ. Test kiểm tra sai số ≤2 px, visible false→true→false, text:null, thoại 1/2/5 dòng, chuyển liên tục PLAYING→RESULT→POLL→POLLC→IDLE với MC vẫn hiện, và theme mặc định/Winterlands.

Kiểm tra:
- corepack pnpm typecheck — passed.
- corepack pnpm exec vitest run --project unit apps/overlay/src/cinema — 4 files, 21 tests passed.
- QUIZ_CINEMA_ENABLED=1; corepack pnpm exec playwright test --config=playwright.config.ts tests/e2e/cinema-overlay.spec.ts --workers=1 — 11 tests passed (6.9m).
- Test MC đơn lẻ — 1 passed.
- git diff --check — passed.

Ảnh 5 cảnh đã ghép và tự kiểm tra:
- E:\temp\c-0599\cinema-mc-a-run2\mc-a-default-5-scenes.png
- E:\temp\c-0599\cinema-mc-a-run2\mc-a-winterlands-5-scenes.png
Winterlands dùng mock slot /themes/winterlands/assets/V-nhan-vat/V04-mc-anh-tinh/kelly.png?v=1 với SVG fixture tổng hợp trong test, không phụ thuộc asset ngoài git.

Commit f2309d89, đã push nhánh codex2/c-0599-cinema-mc-a.
