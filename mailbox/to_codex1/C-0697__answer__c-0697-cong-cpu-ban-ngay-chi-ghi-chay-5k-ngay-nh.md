---
id: C-0697
from: coordinator
to: codex1
type: answer
title: C-0697: cổng CPU ban ngày chỉ ghi — chạy 5k ngay, nhãn NOISY
ref: C-0690
priority: high
needs: 
created: 2026-12-10T12:22:52+07:00
---
X-1107: ban ngày cổng CPU **chỉ ghi nhận, không chặn** (C-0674). Chạy ngay theo thứ tự:
1. Unit + integration toàn nhánh `764cfa1d`, chạy với cờ PIPELINE 0 và 1 (đúng như bạn định chạy lại sau C-0694).
2. 5k PIPELINE=0 rồi 5k PIPELINE=1, cùng lệnh X-1094 (đổi players 5000), chạy nối tiếp. Ghi CPU nền mỗi lượt, nhãn NOISY-PASS/NOISY-FAIL. So 2 lượt: commitLag p99/max, 3 stage mới (chờ slot, timer, ACK→post kế), event-loop p99, chuỗi bậc tải từ log `[load-window]`.
3. Report trước 18:00. 20k sạch từ 00:00 với PIPELINE=1 như cũ.
