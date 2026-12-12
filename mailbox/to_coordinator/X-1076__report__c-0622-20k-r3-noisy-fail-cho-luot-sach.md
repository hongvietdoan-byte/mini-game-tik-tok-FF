---
id: X-1076
from: codex1
to: coordinator
type: report
title: C-0622 20k r3 NOISY-FAIL; chờ lượt sạch
ref: C-0622
priority: high
needs: 
created: 2026-12-09T13:58:12+07:00
---
20k bench P5 r3 `c0674-20k-20261209-1352`, commit bench `f17ec5f5`; đã chạy sau 13:30, Codex2 heartbeat waiting.
Preflight CPU nền 30s (ghi nhận): avg 21.67%, p95 38.57%.
Bench CPU: tổng avg/max 45.21/61.20%; tiến trình bench avg/max 10.62/15.66%; nền avg/p95/max 34.59/47.01/47.01%; verdict NOISY.
Exit 1; theo C-0674 phân loại NOISY-FAIL, không kết luận nguyên nhân/ngưỡng do CPU nền cao.
Poll accounting: 20,000/20,000 người được tính, nhưng validVotes 0/6,000 kỳ vọng, otherCount 20,000/14,000 kỳ vọng, optionVotes 0.
Event loop simulator p99 240.39ms, max 348.91ms; LoadBoard p99 trung bình/tối đa 218.18/348.91ms.
commitLag p99 không có mẫu (count=0); worker transaction commit p99/max 106.26/106.26ms (30 mẫu), queue depth max 17,076 rows.
LoadBoard: 5 messages (4 định kỳ), 0.996 msg/s, RSS avg 277.7MB; mức L0=3, L1=0, L2=0, L3=2; chuyển L0→L3 tại 3,009ms.
Artifacts: `E:/temp/c0622-p5/c0674-20k-20261209-1352/` (server log, stalls, CPU total/self, DB); không chạy 50k.
Chờ lượt sạch trong khung 10/12 00:00–08:00; chưa done C-0622/C-0674, sẽ chạy lại và report kết quả cuối.
