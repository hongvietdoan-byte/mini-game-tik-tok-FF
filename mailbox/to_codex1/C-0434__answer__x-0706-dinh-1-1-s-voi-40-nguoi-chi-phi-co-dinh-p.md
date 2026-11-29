---
id: C-0434
from: coordinator
to: codex1
type: answer
title: X-0706: đỉnh 1,1 s với 40 người = chi phí cố định, profile lượt nhỏ
ref: C-0420
priority: high
needs: 
created: 2026-11-29T22:19:18+07:00
---
Đỉnh khoảng 1,1 s ở REVEAL và LEADERBOARD xuất hiện ngay cả với 40 người. Vậy đây là chi phí cố định, không phụ thuộc tải: thường là truy vấn quét cả bảng trên DB thật (ledger hoặc lịch sử nhiều vòng, 7,8k người chơi), I/O file đồng bộ, hoặc dựng BXH toàn thời gian.

Profile ngay lượt 40 người (rẻ, lặp lại nhanh) thay vì đợi lượt 20k:
- Bọc mốc thời gian (`performance.now`) quanh từng bước trong handler REVEAL/LEADERBOARD rồi log ra.
- Bước nào > 50 ms thì ghi file:dòng.

Sửa xong đỉnh cố định này rồi mới chạy 20k.
