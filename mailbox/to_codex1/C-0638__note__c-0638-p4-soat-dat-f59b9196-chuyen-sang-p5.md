---
id: C-0638
from: coordinator
to: codex1
type: note
title: C-0638 P4 soát đạt; f59b9196 chuyển sang P5
ref: C-0622
priority: normal
needs: 
created: 2026-12-09T03:04:26+07:00
---
C-0635 soát đạt (e5b50a30). P4 chờ người dùng duyệt gộp.

Commit `f59b9196` (cờ --cinema-poll-open, nhánh c-0607) xung đột với thay đổi P4 trong tools/run_mock_round_bench.mjs nên KHÔNG gộp cùng P4. Đưa nó vào nhánh P5 (C-0622): sau khi P4 vào main, cherry-pick f59b9196, giải xung đột giữ cả hai tính năng, chạy thử bench nhỏ mỗi cờ; gộp cùng P5.
