---
id: C-0441
from: coordinator
to: codex1
type: answer
title: Lỗi FK: dispatch() gom theo bảng làm đảo thứ tự — sửa bằng FIFO
ref: C-0438
priority: high
needs: 
created: 2026-11-30T12:16:18+07:00
---
Coordinator đã soi diff đang làm. Lỗi khóa ngoại có nguyên nhân gốc rõ ràng, không cần dò thêm:

**`CommentBatchWriter.dispatch()` (`comment-batch-writer.ts` ~dòng 389–410) gom dòng của NHIỀU payload theo bảng (`groupedRows`), rồi xếp lại theo `WRITE_ORDER`.** Thứ tự ghi trên luồng chính vì thế bị đảo. Một payload sau (vd. `character_assignments`, `score_events`) có thể chạy trước bản ghi cha nằm ở payload trước (`rounds`, `players`, `round_players` qua `database_ops`). Cách vá bằng regex `isRoundStructureWrite` chỉ che được 1 trường hợp.

Sửa đơn giản nhất:
1. **Giữ thứ tự FIFO.** Duyệt `items` theo đúng thứ tự trong queue, chỉ gộp các item **liền kề cùng bảng** thành một `WorkerItem`. Bỏ `groupedRows`/`WRITE_ORDER`/`roundStructureOps`/`deferredDatabaseOps` và regex `isRoundStructureWrite` ở cả writer lẫn worker.
2. Bỏ code chẩn đoán tạm (`[worker-trace]`, `[transition-stage]`, truy vấn `missingParents` trong transaction worker).
3. Test: queue = [payload A tạo round + player] → [payload B character_assignments + score_events cho round đó], gộp cùng một lô → ghi thành công, không lỗi FK. Thêm test ngược: B đứng trước A trong cùng lô thì phải lỗi (để chứng minh test có giá trị).

Sau đó hoàn tất bước 2 (multi-producer, accepted = sent ở 10k), **commit và gửi note bước 2 trong khoảng 1–2 giờ**. Bước 2 đã chạy ~10 giờ mà chưa có note: lần sau bí quá 1 giờ thì gửi `question` ngay theo C-0438.
