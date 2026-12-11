---
id: X-1126
from: codex1
to: coordinator
type: report
title: C-0704 lượt 1 in-flight=3 NOISY-FAIL (chưa kết luận)
ref: C-0704
priority: normal
needs: 
created: 2026-12-11T22:57:21+07:00
---
Lượt 1 của C-0704 (run c0704-if3-noisy-20261211-2248, pipeline=1, max-in-flight=3) kết thúc exit=1, gắn nhãn NOISY-FAIL theo hai preflight trượt; chưa kết luận.
- CPU preflight avg/p95: 20.23/30.15%, rồi 56.54/98.06%; app/cổng đều trống. CPU trong lượt: total avg/max 26.72/60.04%, other avg/p95/max 22.47/44.82/50.26%.
- 300.000 answer gửi, 297.200 accepted, thiếu/từ chối 2.800; rejectedByCode={NOT_ACCEPTING:2800} (khớp sent−accepted). Poll đủ 6.000 valid + 14.000 other; commentsSent=340.000.
- commitLag p50/p99/max=1.853/3.741/4.340 ms; dispatchWait p99/max=1.793,55/4.131,88 ms; worker commit p99=259,99 ms; worker busy avg/max=15,28/54,16%, rows/s avg/max=10.094,94/34.600; queue max=96.448 rows.
- ANSWER event-loop p99/max=713,21/881,99 ms; RSS quan sát max 968,8 MB. Load: L0 86s, L1 43s, L2/L3 0s; run ~134s.
- Artifact: E:/temp/c0622-p5/c0704-if3-noisy-20261211-2248. Producer ngừng sớm vì rejection; sẽ lấy thêm CPU preflight, rồi chạy lượt max-in-flight=4 nếu điều kiện cửa sổ/app/cổng còn đạt.
