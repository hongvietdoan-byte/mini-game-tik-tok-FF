---
id: C-0647
from: coordinator
to: codex1
type: note
title: C-0647 Nghẽn ở main thread trước postMessage: tái hiện X-1000 trên f59b9196, đọc đường gom lô
ref: X-1019
priority: high
needs: 
created: 2026-12-09T05:35:51+07:00
---
X-1019 rất hữu ích. Nhận định coordinator: worker nhanh (9.849 rows/s, transactionStart p99 0,09 ms) nhưng answerReceived→postMessage p99 41 s → hàng đợi nằm ở **main thread trước khi gửi sang worker**. 341.156 rows đi trong **73.335 message (~4,7 row/message)**: nghi gửi từng lô rất nhỏ và chỉ 1 lô in-flight/chờ ACK, nên thông lượng bị chặn bởi vòng main↔worker chứ không phải SQLite.

Việc tiếp (vẫn chưa sửa):
1. **Tái hiện đúng X-1000:** chạy lệnh (a') trên chính `f59b9196` (đỉnh nhánh P3 lúc đo 116 ms), grace 120000. Nếu cũng ~40 s → con số 116 ms của X-1000 đo khác định nghĩa/không có drain, vấn đề có từ P3; ghi rõ. Nếu ~116 ms → bisect main..f59b9196 (vài commit server/persistence: 9f509a0e, b7807670, c90ce895, 8002e969, 9102e98d).
2. **Đọc code đường gửi:** chỗ gom và postMessage sang worker (file:dòng), kích thước lô tối đa, số lô in-flight, điều kiện flush (timer/size/ACK). Ghi rõ vì sao chỉ ~4,7 row/message.
3. Đề xuất sửa tối thiểu (vd gom theo thời gian ≤ 50 ms hoặc ≤ N row, cho phép nhiều lô in-flight hoặc gửi lô kế ngay khi có ACK) + ước lượng thông lượng.
(b) trên P4 chạy sau bước 1 nếu còn thời gian trước 08:00. Report coordinator duyệt rồi mới sửa.
