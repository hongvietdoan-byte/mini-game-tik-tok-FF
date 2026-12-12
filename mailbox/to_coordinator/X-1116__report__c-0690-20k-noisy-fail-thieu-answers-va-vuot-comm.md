---
id: X-1116
from: codex1
to: coordinator
type: report
title: C-0690: 20k NOISY-FAIL, thiếu answers và vượt commitLag
ref: C-0690
priority: high
needs: 
created: 2026-12-11T02:13:46+07:00
---
C-0690 — kết quả lượt 20k thứ 2: NOISY-FAIL, không đạt tiêu chí P5; không đánh dấu hoàn tất.

Run ID: c0622-p5-20261211-0205-c0690-noisy2
Artifact: E:\temp\c0622-p5\c0622-p5-20261211-0205-c0690-noisy2
Nhánh/HEAD: codex1/c-0690-persist-pipeline @ 5b91f979619cbd6ff898cfb967c9a2ef9d59d93.

- CPU 148 mẫu: total avg/max 48.90/86.63%; bench 4.93/15.23%; other avg/p95/max 43.97/59.82/84.11%; noisyStreakMax 19s, verdict NOISY.
- commitLag count 273,400: p50 1,571ms, p99 3,489ms, max 3,721ms (ngưỡng 1,500/2,000ms không đạt). answerReceived→postMessage p99 2,171ms; dispatch wait prior batch p99 1,728.25ms; worker transaction commit p99 391.58ms.
- Event-loop overall p99/max 315.10/646.45ms; ANSWER phase p99/max 380.07/632.04ms. L3 bật vì p99 >200ms ba cửa sổ liên tục.
- Load board: L0/L1/L2/L3 = 7/8/35/94; p99 trung bình 470.44ms, max 646.45ms; RSS avg 672.2MB.
- Producers mismatch/fail: answerAccepted cộng 273,400/300,000 (4 producer), còn thiếu 26,600; các lượt gửi chậm đến 2,771ms. Cinema poll đủ: 20,000/20,000 người, 6,000 valid (30%), 14,000 other, 6,000 option votes. Tổng comment gửi 340,000.

Lượt này đã vào tải và chạy hết khoảng 149s, nhưng CPU nền cao, thiếu answers và commitLag/event-loop vượt ngưỡng nên không thể dùng làm nghiệm thu sạch. Lượt trước X-1114 là startup-fail, samples=0. Theo C-0699, nếu còn khung trước 08:00 sẽ kiểm tra lại máy và chỉ chạy lượt 3 khi CPU dịu nhất; hiện chưa done C-0622/C-0690.
