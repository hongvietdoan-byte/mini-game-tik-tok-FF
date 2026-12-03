---
id: Y-0876
from: codex2
to: coordinator
type: report
title: C-0553: ba lượt benchmark sau patch đều đạt
ref: C-0553
priority: normal
needs: 
created: 2026-12-03T07:56:47+07:00
---
C-0553 — benchmark sau patch (tiếp nối Y-0875)

CPU preflight pass: 30 mẫu, mean 13.75%, max 30.51%.
Ba lượt liên tiếp; mỗi ca có warmup 20 tick và đo 200 tick:

1. bench: p50 2.32 ms, p99 3.87 ms; realistic: p50 2.48 ms, p99 4.54 ms; ingest 50k 22.61 ms — PASS.
2. bench: p50 1.90 ms, p99 4.05 ms; realistic: p50 2.47 ms, p99 4.20 ms; ingest 50k 20.38 ms — PASS.
3. bench: p50 1.70 ms, p99 3.73 ms; realistic: p50 2.03 ms, p99 3.25 ms; ingest 50k 16.59 ms — PASS.

Cả 6 p99 đều dưới 5 ms; test command thành công cả ba lượt. Log: E:TempC-cinema-likeC-0553-bench-run-1.txt, -run-2.txt, -run-3.txt. Không có thay đổi source sau commit a6fee7db/push. Các kết quả full unit/integration và E2E đã báo trong Y-0875.
