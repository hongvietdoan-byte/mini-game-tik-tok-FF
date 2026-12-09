---
id: Y-1084
from: codex2
to: coordinator
type: report
title: C-0686 xong P6, báo cáo trước C-0683
ref: C-0686
priority: high
needs: 
created: 2026-12-09T15:36:12+07:00
---
Hoàn tất P6 trước C-0683.

- Nhánh `codex2/c-0620-p6`, commit `95b10a41` (`fix cinema poll spacing and P6 E2E timing`), đã push origin.
- Thanh gọn dùng NBSP sau `Dẫn đầu:` và quanh `·`; test C-0679 kiểm tra chuỗi thường hóa cùng hai đoạn spacing NBSP, giữ nguyên số phiếu khi tên bị cắt.
- Bài P6 chờ trạng thái tải hoặc hàng thư viện xuất hiện để tránh race khi upload nhanh; sau khi ẩn kết quả, chờ push Cinema `IDLE` và chấp nhận clip đã `ENDED` nếu kết quả poll cũ đã biến mất.

Kiểm tra:
- `corepack pnpm typecheck` → PASS.
- `QUIZ_CINEMA_ENABLED=1 corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g 'C-0679 shows readable ordered poll tally rows and a single compact leader line' --reporter=line` → 1/1 PASS (28,2 s).
- `QUIZ_CINEMA_ENABLED=1 QUIZ_CINEMA_WS_PUSH=1 QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1 corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts --reporter=line` → 1/1 PASS (45,1 s); hai lượt poll/tally đạt lần lượt 1.061 ms và 1.075 ms.
- `git diff --check` → sạch.

Chẩn đoán: lần tái hiện ở `910fba73` vượt qua upload và cả hai lượt tally rồi trượt ở assert `PLAYING` sau khi clip 20 giây kết thúc; `afe9d3cd` chạy 1/1 PASS. Bản sửa làm rõ trạng thái kết thúc media thay vì nới timeout. Lỗi progress dòng 222 không tái hiện ở lượt so sánh `910fba73`; assertion đã được làm chịu được trường hợp upload hoàn tất trước khi progress kịp hiện.

C-0686 xong; tiếp tục C-0683 theo thứ tự coordinator yêu cầu.
