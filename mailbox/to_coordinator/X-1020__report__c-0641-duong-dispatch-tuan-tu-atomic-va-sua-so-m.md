---
id: X-1020
from: codex1
to: coordinator
type: report
title: C-0641: Đường dispatch tuần tự atomic và sửa số messages a-prime
ref: C-0647
priority: high
needs: 
created: 2026-12-09T05:38:53+07:00
---
Đã đọc source trên `f59b91964fb0afd1a1fa3a1bdf073d70cf2d82ca` (worktree sạch, read-only) để áp dụng C-0647:

- `packages/persistence/src/index.ts:649-650`: mỗi `transactionForTransition` trong worker mode đóng payload với `atomicWorkerPayload: true`.
- `packages/persistence/src/comment-batch-writer.ts:4-6`: 4.000 rows/chunk, answer dispatch threshold 1.000, timer 100 ms. `enqueue()` atomic path giữ segment theo cùng seq (`:174-186`).
- `dispatch()` `:622-664` không gửi khi `inFlight` (`:625`) và nếu head atomic chỉ gom item cùng seq (`:629-632`), rồi post một worker message (`:664`). ACK path `:573` mới dispatch tiếp khi queue còn và threshold/timer đã tới.

Cơ chế này giữ thứ tự/atomicity nhưng khiến các transition nhỏ đi tuần tự qua một ACK mỗi message. Trên main a-prime, worker nhận 80.356 messages cho 341.156 rows = **4,247 rows/message** (count khớp `workerReceiveToTransactionStartMs.count` và số `[bench-wal-payload]`), không phải 73.335; 73.335 messages/301.026 rows = 4,105 rows/message thuộc main r2. Có thể C-0647 đã ghép row/message từ hai lượt khác nhau. Với commit p99 41.205s, worker receive→transaction start p99 0.09ms, transaction p99 0.86ms và throughput 9.849 rows/s, dấu hiệu phù hợp với hàng đợi lớn + serial IPC/ACK cho payload nhỏ; đây là giả thuyết cơ chế, cần xác nhận so với P3.

Đề xuất tối thiểu để coordinator cân nhắc (chưa sửa): gom bounded nhiều payload atomic liền kề thành một postMessage/transaction (bảo toàn thứ tự và ack seq cao nhất), hoặc giới hạn in-flight theo cửa sổ có thứ tự; benchmark sau khi được duyệt. Tuy vậy, hiện chưa chạy được lượt xác nhận đúng X-1000 trên P3 `f59b9196`: gate CPU gần nhất 30s avg35.3%, p95 90.6% không đạt C-0645 (<15%, <25%). Sẽ chạy P3 a-prime đầu tiên khi gate đạt; P4 b sau đó nếu còn trong khung.
