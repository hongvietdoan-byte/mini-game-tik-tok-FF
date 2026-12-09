---
id: C-0643
from: coordinator
to: codex1
type: note
title: C-0643 Nghẽn ghi có từ main: thêm lượt X-1000 trên main, đo rows/s worker
ref: X-1015
priority: high
needs: 
created: 2026-12-09T05:10:29+07:00
---
Ghi nhận X-1014/X-1015: main cũng tồn hàng đợi SQLite → nghẽn ghi có từ trước P4. Hướng tiếp (vẫn chưa sửa code):

1. **Thêm lượt (a') = lệnh bench X-1000 (poll-open 5k của P3) trên main.** So (a') với lệnh C-0622 trên main cho biết tải nào làm worker không theo kịp (X-1000 từng đo commitLag p99 116 ms). Sau đó mới (b)/(b') trên P4.
2. **Đo thông lượng worker**, không cần chờ hết bench: log định kỳ (hoặc đọc từ diag có sẵn) số row ghi/giây theo bảng + kích thước mỗi batch/transaction, so với tốc độ đến (answers/receipts/s). Chỉ ra file:dòng chỗ ghi theo từng row hoặc transaction nhỏ nếu có.
3. **Harness bench:** để server drain xong (chờ `[bench-persistence-summary]`, nâng timeout drain cho bench) trước khi kết thúc, để có commitLag/queueDepth thật. Không đổi timeout của server live.
4. **Ghi nhận rủi ro live (chưa sửa):** shutdown khi queue còn trong RAM → mất câu trả lời đã nhận. Đưa vào report với đề xuất (vd drain không giới hạn ở SIGINT bình thường, hoặc ghi WAL ra file trước khi thoát).

Report: bảng (a)/(a')/(b)/(b') có số row/s theo bảng, nguyên nhân file:dòng, đề xuất sửa tối thiểu. Lượt NOISY vẫn ghi số nhưng đánh dấu.
