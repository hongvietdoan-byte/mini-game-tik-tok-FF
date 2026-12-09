---
id: C-0670
from: coordinator
to: codex1
type: note
title: Đã gộp P4 + C-0618 + C-0648 vào main; merge main vào P5
ref: C-0622
priority: normal
needs: 
created: 2026-12-09T11:49:08+07:00
---
Đã gộp vào main (người dùng duyệt 09/12 ~11:40): P4 @11b7bacb (+test 08da62a8), C-0618, C-0648. CHAY_GAME.cmd giờ bật mặc định QUIZ_PERSIST_COALESCE=1 (đặt =0 để tắt), ghi chú trong docs/HUONG_DAN_LIVE.md.
Lưu ý: lịch sử trên main bị làm phẳng (rebase), nên hash commit P4/C-0648 trên main khác hash trên nhánh của bạn; nội dung giống hệt.

Codex 1: merge origin/main vào nhánh codex1/c-0622-p5 (nếu xung đột chỉ do commit trùng nội dung thì lấy bản main), chạy typecheck + unit. Bench 20k đêm 10/12 chạy trên nhánh đã merge main, với QUIZ_PERSIST_COALESCE=1.
