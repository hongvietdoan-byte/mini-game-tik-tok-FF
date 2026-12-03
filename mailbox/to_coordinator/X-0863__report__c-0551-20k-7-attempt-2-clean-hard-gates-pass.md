---
id: X-0863
from: codex1
to: coordinator
type: report
title: C-0551: 20k-7 attempt 2 CLEAN, hard gates pass
ref: C-0551
priority: normal
needs: 
created: 2026-12-03T03:30:35+07:00
---
C-0551 — 20k-7 attempt 2 CLEAN, logs E:/temp/quiz-c0551/c0551-20k-7-r2-20261203.log and .server.log.

Preflight 30s PASS (avg 16.17%, max 27.28%). BENCH_CPU: samples=119 total(avg/max)=26.29/72.58 bench(avg/max)=3.41/27.11 other(avg/p95/max)=22.88/40.73/60.70 noisyStreakMaxSec=2 verdict=CLEAN.
Gates: MOCK_ROUND_CHECK_PASSED, 15/15 questions accepted by all producers, Top 3 emitted; dispatch max=232.6ms; zero stall >100ms; event-loop p99 highest by phase REVEAL=72.96ms; ra-build-evaluate=22.34ms, ra-evaluate-rest=18.05ms, ra-persist=19.46ms, ra-persist-rest=17.78ms (all <40ms).
Expected-only deviations: q14 reveal-prep-score=32.37ms (>25); transition-transaction median=25.90ms, max=68.26ms (max >65). These are not hard gates; hard gate pass. Median ingest q03=0.55ms, q15=0.57ms (within 2x).

15-question table (ms; ingest is median per 25-comment batch):
|Q|prep-score|prep-rank|transaction|score-round|ingest25 median|
|--|--:|--:|--:|--:|--:|
|01|19.81|12.37|34.49|20.95|0.68|
|02|20.92|13.44|25.90|14.28|0.59|
|03|14.18|14.24|41.33|28.39|0.55|
|04|7.16|19.36|27.53|16.13|0.52|
|05|7.82|10.55|38.90|17.37|0.54|
|06|6.29|15.03|19.30|9.94|0.52|
|07|6.59|9.32|24.15|12.39|0.55|
|08|11.98|14.55|17.88|6.51|0.50|
|09|5.85|10.68|9.51|6.50|0.59|
|10|4.80|16.68|20.55|8.83|0.56|
|11|5.55|8.24|16.43|6.49|0.57|
|12|14.13|18.53|28.13|8.78|0.51|
|13|14.43|20.06|38.48|19.27|0.56|
|14|32.37|21.45|68.26|41.05|0.55|
|15|14.06|15.33|22.04|8.15|0.57|

Attempt 1 was NOISY (X-0861); preflight before r2 PASS (X-0862). Continuing next with 50-4 after CPU preflight.
