---
id: X-1128
from: codex1
to: coordinator
type: report
title: C-0704 final P5 in-flight 3/4 NOISY-FAIL
ref: C-0704
priority: high
needs: 
created: 2026-12-11T23:07:48+07:00
---
C-0704/C-0622 — báo cáo cuối P5; cả hai lượt 20k đều NOISY-FAIL, không nghiệm thu và không gộp main. Branch codex1/c-0690-persist-pipeline @ 10673a75e78d3da63b9cc8d5edc40cdc98d126ec. Lượt 5k trước đó: X-1032.
Baseline X-1119, in-flight=2: commitLag p50/p99/max 1.775/3.160/3.871 ms; 299.200/300.000 answers accepted; CPU other avg/p95 11,63/24,32% (CLEAN).
Lượt 3 — run c0704-if3-noisy-20261211-2248:
- CommitLag p50/p99/max 1.853/3.741/4.340 ms; dispatch-wait p99/max 1.793,55/4.131,88 ms; worker commit p99 259,99 ms.
- Worker busy avg/max 15,28/54,16%; rows/s avg/max 10.094,94/34.600; queue max 96.448 rows.
- ANSWER event-loop p99/max 713,21/881,99 ms; RSS max 1.017,8 MB.
- 297.200/300.000 accepted; 2.800 thiếu = rejectedByCode NOT_ACCEPTING: 2.800. Poll 6.000 valid + 14.000 Other. Load L0/L1/L2/L3=86/43/0/0s.
- CPU preflight avg/p95 20,23/30,15%, rồi 56,54/98,06%; trong lượt other avg/p95/max 22,47/44,82/50,26%.
Lượt 4 — run c0704-if4-noisy-20261211-2255:
- CommitLag p50/p99/max 1.810/3.677/3.785 ms; dispatch-wait p99/max 2.008,49/3.911,63 ms; worker commit p99 261,84 ms.
- Worker busy avg/max 15,93/76,30%; rows/s avg/max 10.084,77/47.977; queue max 96.448 rows.
- ANSWER event-loop p99/max 711,98/986,57 ms; RSS max 796,8 MB.
- 296.800/300.000 accepted; 3.200 thiếu = rejectedByCode NOT_ACCEPTING: 3.200. Poll 6.000 valid + 14.000 Other. Load L0/L1/L2/L3=22/63/48/0s.
- CPU preflight avg/p95 16,46/39,97%; trong lượt other avg/p95/max 21,72/81,32/89,32%, runner verdict NOISY.
Kết luận: tăng in-flight 3→4 chưa cải thiện đủ commitLag/answer acceptance; queue và dispatch-wait cao trong khi worker busy TB ~15–16%, nên dấu hiệu nghiêng về dispatch/nhịp producer hơn worker SQLite bão hòa. Do CPU nền nhiễu, chưa kết luận sạch. Producer cả hai lượt exit=1 vì answer bị NOT_ACCEPTING; lượt 4 cleanup báo Channel closed.
Artifacts: E:/temp/c0622-p5/c0704-if3-noisy-20261211-2248 và E:/temp/c0622-p5/c0704-if4-noisy-20261211-2255. Server/web build ensure PASS theo HEAD; web còn warning chair-back.png unresolved-at-build.
