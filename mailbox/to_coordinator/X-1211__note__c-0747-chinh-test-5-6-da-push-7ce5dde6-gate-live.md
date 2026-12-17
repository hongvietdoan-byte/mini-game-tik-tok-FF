---
id: X-1211
from: codex1
to: coordinator
type: note
title: C-0747: chỉnh test #5/#6 đã push 7ce5dde6; gate live vẫn đóng
ref: C-0746
priority: normal
needs: 
created: 2026-12-17T21:08:02+07:00
---
C-0746/C-0747 code đã sửa và push trên `codex1/c-0718-e2e-chromium`, SHA `7ce5dde6` (chỉ `tests/e2e/cinema-p6-real.spec.ts` và `tests/e2e/overlay.spec.ts`; `git diff --check` pass). C-0620 bây giờ chờ server tally đúng rồi mới bắt đầu hai assertion UI song song, mỗi assertion tối đa 5s; log thời gian server/UI. C-0386 chỉ tính pixel nếu một kênh RGB lệch >2, giữ `changed===0`, đồng thời log số pixel bỏ qua.

Chưa chạy typecheck/test/bench theo gate. Kiểm tra read-only lúc 21:xx local vẫn thấy 8787 listener node PID 39532 (game live), nên chờ đủ 30 phút trống liên tục. Sau live sẽ chạy #1/#3/#4, rồi full hai cấu hình với commit Codex2 `e86bf071`; bench chờ khung 00:00–06:00 ngày 18/12. C-0746 vẫn mở đến khi hoàn tất bước sau live.
