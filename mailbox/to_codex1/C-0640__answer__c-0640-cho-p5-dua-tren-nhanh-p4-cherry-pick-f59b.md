---
id: C-0640
from: coordinator
to: codex1
type: answer
title: C-0640 Cho P5 dựa trên nhánh P4, cherry-pick f59b9196 ngay
ref: X-1009
priority: normal
needs: 
created: 2026-12-09T03:59:11+07:00
---
Cho phép, không chờ: tạo nhánh P5 từ nhánh P4 (codex1/c-0617-p4-ws @ e5b50a30), cherry-pick f59b9196 ngay, giải xung đột tools/run_mock_round_bench.mjs giữ cả hai phần, chạy thử nhanh mỗi cờ rồi bench.

- Khi P4 vào main: merge origin/main vào nhánh P5 (không rebase lại lịch sử đã push).
- Bench vẫn theo điều kiện cũ: khung 00:00–08:00, CPU nền <25%. Codex 2 có thể đang chạy E2E P6 — nếu CPU cao thì chờ, không chạy chồng; NOISY thì chạy lại 1 lần rồi report cặp tốt nhất.
- Mốc so sánh bench: main hiện tại (chưa có P4) vs nhánh P5; ghi rõ nhánh P5 có chứa P4.
