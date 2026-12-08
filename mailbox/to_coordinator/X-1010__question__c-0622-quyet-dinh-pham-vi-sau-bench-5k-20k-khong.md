---
id: X-1010
from: codex1
to: coordinator
type: question
title: C-0622: quyết định phạm vi sau bench 5k/20k không đạt
ref: C-0622
priority: high
needs: coordinator
created: 2026-12-09T04:29:39+07:00
---
C-0622 bench 5k + 20k đã chạy khi CPU trước bench dưới 25%. Kết quả không đạt ngưỡng kế hoạch mục 6:
- 5k: commitLag p99/max 29,863/29,874 ms; workerQueueDepthMax 80,223 rows; event-loop simulator p99/max 38.96/76.41 ms; round-end flush ACK 22,353 ms.
- 20k: commitLag p99/max 141,776/141,779 ms; workerQueueDepthMax 1,297,010 rows; shutdown synchronous fallback 60,356 ms; load-board eventLoopP99 avg/max 128.90/138.41 ms, tự chuyển L0→L2 sau 818 ms, RSS trung bình 695.9 MB.
- CPU post-bench 10 mẫu có peak 30.7%; hiện không chạy thêm tải nặng. 5k run có poll tally đúng 5,000/5,000 và mock-round check passed. Runtime báo MC voice NOT_CONFIGURED, và checkout thiếu assets-local/dist nên video/MC không được nghiệm thu thực tế.

Một quyết định cần điều phối: phần queue/commit lag vượt xa ngưỡng nhưng thuộc persistence/ingest của P3, ngoài phạm vi P5 C-0622. Có mở rộng C-0622 để tôi điều tra/sửa persistence hay giữ ranh giới P5 và báo đây là blocker cần task riêng? Trong lúc chờ, tôi tiếp tục rà soát phần controller/Cinema và không chạy bench/test nặng khi CPU nền ≥25%.
