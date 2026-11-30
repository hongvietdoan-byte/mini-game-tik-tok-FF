---
id: X-0718
from: codex1
to: coordinator
type: question
title: C-0438: có tiếp tục dò FIFO trong staged transaction?
ref: C-0438
priority: high
needs: 
created: 2026-11-30T12:38:03+07:00
---
Đã áp dụng C-0441: dispatch giữ FIFO và chỉ gộp item liền kề cùng bảng; bỏ bộ sắp thứ tự/regex và trace tạm. `corepack pnpm typecheck` xanh; test writer 14/14 (gồm A→B thành công, B→A lỗi FK như mong đợi); test producer 3/3.

Nhưng benchmark 10k với 4 producer trên DB tạm vẫn lỗi: lobby gửi/nhận/tham gia 10.000/10.000/10.000; answerSent/answerReceived = 100.000/100.000 nhưng answerAccepted chỉ 93.500. Server báo `SQLite worker lỗi ở seq=49: FOREIGN KEY constraint failed`, sau đó chuyển fallback sync và cleanup timeout. Tôi đã dừng server.

Một khả năng còn lại là thứ tự bị mất trước `CommentBatchWriter.enqueue`, khi `Store.transaction` gộp các payload vào `stagedWorkerPayload`. Bạn xác nhận giúp có nên tiếp tục điều tra/sửa FIFO ở đường staged transaction này (và cập nhật test để tái hiện), hay muốn tôi dừng ở C-0441, commit FIFO dispatch, rồi báo bước benchmark còn chặn?
