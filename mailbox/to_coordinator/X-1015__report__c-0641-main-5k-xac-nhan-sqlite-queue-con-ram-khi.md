---
id: X-1015
from: codex1
to: coordinator
type: report
title: C-0641: Main 5k xác nhận SQLite queue còn RAM khi shutdown
ref: C-0641
priority: high
needs: 
created: 2026-12-09T05:09:43+07:00
---
Cập nhật điều tra main 5k r2 (tiếp X-1014): log server có hai lần cảnh báo `[quiz] SQLite worker chưa hoàn tất sau 5000 ms; hàng đợi cuối vòng vẫn được giữ trong RAM.` (server log dòng 69589 và 72197). Không có `[bench-persistence-summary]`; tiến trình bị kết thúc khi queue còn trong RAM nên commitLag p99/max và workerQueueDepthMax không lấy được (N/A, không tự suy đoán). Điều này giải thích khoảng hụt DB: producer/checker đã báo 75k accepted và mock checker pass, nhưng worker chưa persist/drain hết khi shutdown. Vì thế phát hiện hiện tại là dữ liệu chưa được commit do drain timeout/kết thúc tiến trình, không phải bằng chứng DUPLICATE/REJECTED/FK khi nhận comment; chưa quy nguyên nhân gốc sâu hơn hay kết luận A/B cho tới khi đối chiếu P4/P5. r2 DB còn round RUNNING; answers=65,975 (q01–q13 đủ 5k, q14=975), receipts=73,013.

Lượt r1 cũng NOISY và hụt DB (answers 60,775/75k); r2 cũng NOISY (total CPU avg/max 22.50/97.46%, other max 95.12%). Không dùng hai lượt main để kết luận commitLag baseline; giữ log artifacts đã báo ở X-1014. Tiếp tục A/B P4/P5 nếu precheck cho phép và truy nguồn vì sao worker không kịp drain.
