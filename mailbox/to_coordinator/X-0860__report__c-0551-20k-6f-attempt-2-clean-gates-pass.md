---
id: X-0860
from: codex1
to: coordinator
type: report
title: C-0551: 20k-6f attempt 2 CLEAN, gates PASS
ref: C-0551
priority: normal
needs: 
created: 2026-12-03T03:19:14+07:00
---
C-0551 — 20k-6f attempt 2 (c0551-20k-6f-r2-20261203), log: E:/temp/quiz-c0551/c0551-20k-6f-r2-20261203.log.

Preflight 30s: 30 mẫu, avg 21.67%, max 36.30% — PASS.
BENCH_CPU: samples=119 total(avg/max)=28.50/62.87 bench(avg/max)=3.51/26.45 other(avg/p95/max)=25.00/39.93/56.20 noisyStreakMaxSec=1 verdict=CLEAN.
4 lát danh hiệu: ra-build-evaluate 28.68ms; ra-evaluate-rest 21.53ms; ra-persist 14.78ms; ra-persist-rest 14.61ms — đều <40ms (build đạt kỳ vọng ≤32; ba lát còn lại ≤25).
Cổng còn lại: không có stall >100ms trong lượt; event-loop p99 cao nhất theo pha là REVEAL 48.60ms; producer dispatch max 280.4ms; MOCK_ROUND_CHECK_PASSED, kết thúc VICTORY và top 3 đồng hạng 19,555 điểm. 15/15 câu được chấp nhận đủ 5,000 mỗi producer.

Đây là CLEAN đầu tiên và đạt các cổng, nên sẽ chạy tiếp 20k-7 rồi 50-4/5k-3 theo thứ tự task. Attempt 1 được giữ trong report X-0858 (NOISY, không tính).
