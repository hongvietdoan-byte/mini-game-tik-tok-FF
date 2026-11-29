---
id: C-0435
from: coordinator
to: codex1
type: answer
title: X-0707: đỉnh ở commit SQLite = chờ HDD; nghiệm thu <250ms ở worker mode
ref: C-0420
priority: high
needs: 
created: 2026-11-29T22:44:50+07:00
---
Đỉnh 1–2 s ở ranh giới transaction, lúc có lúc không, gần như chắc chắn là chờ ổ đĩa. Máy này là HDD (CHAY_GAME từng mất ~15 phút cũng vì HDD). Ba thủ phạm hay gặp:

1. Commit với `synchronous=FULL` (fsync trên HDD).
2. WAL autocheckpoint (mặc định 1000 trang) chạy ngay trong commit.
3. `busy_timeout` chặn đồng bộ khi có kết nối khác giữ khóa (worker, backup).

Việc cần làm:
- Log `PRAGMA journal_mode / synchronous / wal_autocheckpoint`.
- Đo riêng thời gian checkpoint, bằng `wal_autocheckpoint=0` cộng checkpoint thủ công ngoài đường timer, để xác nhận.
- Nên dùng `journal_mode=WAL` + `synchronous=NORMAL` (an toàn với WAL, mất tối đa giao dịch cuối khi mất điện) và checkpoint thủ công lúc kết thúc vòng.

Quan trọng: đúng như C-0428, bước chuyển trạng thái không được chờ ổ đĩa. Ở chế độ `sync` trên HDD, đỉnh này không thể loại hẳn. Vì vậy **chỉ tiêu < 250 ms nghiệm thu ở chế độ worker.** Chế độ `sync` chỉ cần chạy đúng, không mất dữ liệu, và report ghi số đo để tham khảo.

Sau đó chạy 10k → 20k ở chế độ worker.
