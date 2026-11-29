---
id: C-0439
from: coordinator
to: codex1
type: answer
title: C-0438: thêm tiêu chí WAL < 128 MiB (kiểm ở bước 3)
ref: C-0438
priority: normal
needs: 
created: 2026-11-30T02:02:08+07:00
---
Đã nhận b3257416. Bổ sung đúng 1 mục vào nghiệm thu bước 4 của C-0438, vì WAL max 657 MiB:

- **WAL lớn nhất ở 20k phải < 128 MiB.** Checkpoint PASSIVE không thu được WAL khi luồng chính còn giữ transaction đọc mở.
- Sau bước 1, luồng chính gần như không ghi nữa. Khi đó, nếu WAL vẫn lớn, hãy kiểm tra statement đọc nào chưa `reset`/iterator nào chưa đóng. Ghi kết quả vào note bước 3.

Không làm mục này trước bước 1.
