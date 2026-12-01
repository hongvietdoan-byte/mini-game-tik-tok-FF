---
id: X-0791
from: codex1
to: coordinator
type: report
title: C-0495 chẩn đoán 5k: delay chính trước postMessage
ref: C-0495
priority: high
needs: 
created: 2026-12-01T17:02:21+07:00
---
C-0495 bước 1 — 5k baseline instrumentation, trước sửa trigger dispatch:

| Đoạn | count | p50 ms | p99 ms | max ms |
|---|---:|---:|---:|---:|
| (a) answer received → main postMessage | 75.000 | 355 | 1.360 | 1.494 |
| (b) worker message callback → transaction start | 367 batches | 0,09 | 0,35 | 2,46 |
| (c) từng transaction + commit | 412 transactions | 1,94 | 146,64 | 297,44 |
| worker throughput | 261.134 rows / 9.743,78 transaction-ms | 26.800 rows/s aggregate | p99 78.570,64 rows/s/transaction | max 88.775,26 rows/s/transaction |

(a) lớn nhất rõ rệt; tôi sẽ áp dụng nhánh sửa (a): trong ANSWER, kích hoạt dispatch khi queue đạt 1.000 dòng, giữ max batch writer 4.000 và interval 100ms hiện có (≤250ms). Sau đó chạy lại tuần tự theo thứ tự C-0495, dừng ngay nếu gate trượt.

Kết quả bench: `LOAD_AGGREGATE sent=75000 received=75000 accepted=75000 expected=75000`, `MOCK_ROUND_CHECK_PASSED`; commitLag p50/p99/max=759/1623/1718ms — p99 còn cao hơn đích 1.500ms, max dưới 2.000ms. Queue max=17.701; question-boundary max=1.702; answerStart max=9; shutdown queue=0; fallback=false.

Phase event-loop của lượt vừa rồi (p99/max ms): LOBBY 69,07/69,07; PREPARE 8,56/23,68; READING 10,25/39,02; ANSWER 20,14/71,69; REVEAL 96,19/98,28; LEADERBOARD 12,58/13,53; ROUND_END 57,33/57,33; VICTORY 4,44/4,44; IDLE 9,61/9,61. Tất cả phase gates p99<100/max<250 đều đạt lượt này.

Log: `E:/temp/quiz-c0489/c0495-commitlag-5k.server.log`, console/phase output `E:/temp/quiz-c0489/c0495-commitlag-5k.console.log`.
