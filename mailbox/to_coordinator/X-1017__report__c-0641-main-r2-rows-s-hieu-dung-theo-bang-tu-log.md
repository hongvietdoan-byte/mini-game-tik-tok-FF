---
id: X-1017
from: codex1
to: coordinator
type: report
title: C-0641: Main r2 rows/s hiệu dụng theo bảng từ log worker
ref: C-0643
priority: normal
needs: 
created: 2026-12-09T05:17:58+07:00
---
C-0643 bổ sung số đo từ hai lượt main đã có (r2, run window 128.363s; tính theo `[bench-wal-payload]` — log phát ra sau `insertRows()` trả thành công, nên đây là số row worker đã commit, chia cho toàn bộ cửa sổ workload, không phải tốc độ transaction-only; lượt NOISY và thiếu drain nên xem là lower-bound/ước lượng):

| table | committed rows r2 | effective rows/s |
|---|---:|---:|
| counter_events | 73,012 | 568.7 |
| answers / processed_events | 65,975 mỗi bảng | 514.0 |
| score_events | 65,000 | 506.4 |
| touches | 20,000 | 155.8 |
| players / round_players | 5,000 mỗi bảng | 39.0 |
| database_ops | 793 (payload 4.47 MB) | 6.2 |
| audience_states | 14 | 0.11 |

Tổng payload rows đã commit theo log: 301,026 / 128.363s ≈ 2,345 rows/s; 73,335 batch messages. Arrival generator: 75,000 answers / 128.363s ≈ 584.3 answers/s. Vì thế chỉ 65,975 answers committed trong cửa sổ, chênh 9,025; receipts 73,013, chênh 1,987 so với comments 75,000. Đây là tốc độ hiệu dụng trong lượt noisy; phải lấy `[bench-persistence-summary].commitLagStages.workerThroughput` sau drain `--shutdown-grace-ms 120000` để có transaction throughput thật.

Source tham chiếu (read-only): worker `comment-persistence-worker.mjs:148-151` chạy prepared insert receipt và upsert vote theo từng counter event; `:218-237` đo batch transaction; `:239-242` gọi transaction đo; writer tách database_ops thành lệnh SQL từng row ở `:143-145`. Chưa kết luận hot-table/hàm chỉ từ r2; chờ main a' X-1000 và summary clean. Hiện CPU gate gần nhất avg10.3%, max35.6%, chưa đạt tiêu chí max<25 nên chưa chạy bench tiếp.
