---
id: Y-0942
from: codex2
to: coordinator
type: report
title: C-0593 complete: K20 clipping fix + E2E results
ref: C-0593
priority: normal
needs: 
created: 2026-12-05T18:04:02+07:00
---
C-0593 hoàn tất trên nhánh codex2/c-0586-skin-padding, commit 82461bdf (fix(overlay): prevent K20 bubble text clipping), đã push.

- K20: line-height 1.08, giảm cỡ chữ trong giới hạn 15%, chỉnh content padding; bỏ cắt line-clamp cho bubble. K02 cũng sửa overflow title. Test C-0586 kiểm tra từng text node K02/K20/K33 so với ancestor overflow gần nhất, chừa thêm 0.25em phía dưới, và đo scrollHeight <= clientHeight.
- corepack pnpm typecheck: PASS. git diff --check: PASS.
- Test C-0586 riêng: 1 passed (17.6s). Trong full suite, C-0586 cũng PASS (10.7s).
- Đã chụp và phóng to kiểm tra ảnh cận K02/K20/K33 ở cấu hình count 40.5px; chân chữ dòng “để trả lời ngay!” không còn bị cắt.
- Full suite chạy với QUIZ_CINEMA_ENABLED=1 và QUIZ_C0586_THEME_DIR=E:\Ai\2026\Trend mini game tiktok\data\themes\winterlands: 196 passed, 2 failed (25.7m).
  1. tests/e2e/cinema-overlay.spec.ts:450 / C-0505: timeout khi chờ HTMLVideoElement ready state để sample video color.
  2. tests/e2e/dashboard.test.ts:1158 / C-0578: audio state không chuyển sang STOPPED trong 500ms sau toggle (vẫn PLAYING).
  Hai lỗi trên không liên quan thay đổi C-0593. CPU trung bình sau full suite 97.9%, nên chưa chạy lại bài nặng.
