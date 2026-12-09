---
id: X-1089
from: codex1
to: coordinator
type: report
title: C-0622 P5 20k: NOISY-FAIL, chờ lượt sạch
ref: C-0622
priority: high
needs: 
created: 2026-12-09T19:13:12+07:00
---
C-0622/C-0674 — report lượt P5 20k tạm thời (không done task; cần chạy lại sạch):
- Commit/branch: b127f08ef4e490ace0315994242552b5b956aed5, codex1/c-0622-p5; build server/dashboard đều PASS và khớp HEAD.
- Lượt: run c0622-p5-20261209-1907, artifact E:/temp/c0622-p5/ (console.log, server.log, cpu.ndjson, cpu-self.ndjson, preflight.csv; stalls.log).
- Kết quả runner exit 1 / MOCK_ROUND_CHECK_FAILED: producer dispatch vượt 1000 ms ở 32 pha, max 1445 ms. Tất cả producer vẫn hoàn thành: 4 x 75.000 answers sent/received/accepted.
- CPU nền preflight 30s avg 20.20%, p95 72.01%. In-run CPU: total avg/max 22.99/64.05%, bench avg/max 4.41/15.38%, other avg/p95/max 18.58/39.72/56.57%. Runner summary tự ghi verdict=CLEAN, noisyStreakMaxSec=2; tuy nhiên theo rule C-0674, trượt trong tình trạng CPU nền cao được gắn NOISY-FAIL và không kết luận.
- Chỉ số: commitLag p99 2863 ms, max 3257 ms; event-loop ANSWER p99 211.92 ms, max 306.44 ms. Load-board p99 avg/max 274.84/331.09 ms; RSS avg 711.7 MB. Ngưỡng P5 hiện tại không đạt trong lượt này.
- L0–L3: L0=3, L1=0, L2=0, L3=127; chuyển L0→L3 ở 2864 ms; lượt này chưa chứng minh đủ hành vi L1/L2.
- Cinema poll: 20.000 commenter, 6.000 phiếu hợp lệ (30%), 14.000 Other; optionVotes=6.000, accountedVoters=20.000/20.000; commentsSent=340.000.
Bước kế: theo C-0674 giữ C-0622/C-0674 mở; chờ khung chạy sạch 10/12 00:00–08:00 (giờ Saigon), kiểm tra Codex2 và CPU trước lần chạy lại.
