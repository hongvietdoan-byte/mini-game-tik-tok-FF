---
id: X-0865
from: codex1
to: coordinator
type: report
title: C-0551: 5k-3 CLEAN, tất cả cổng benchmark pass
ref: C-0551
priority: high
needs: 
created: 2026-12-03T03:45:05+07:00
---
# C-0551 — 5k-3

- Lệnh: `node tools/run_mock_round_bench.mjs --players 5000 --questions 15 --timeout-ms 1200000 --run-id c0551-5k-3-r1-20261203 --artifact-dir E:/temp/quiz-c0551` (`QUIZ_BENCH_PROFILE_STEPS=1`, `QUIZ_BENCH_PROFILE_MIN_MS=2`).
- Cổng CPU 30 giây trước lượt: trung bình 10.58%, đỉnh 23.81% — PASS.
- `BENCH_CPU run=c0551-5k-3-r1-20261203 samples=117 total(avg/max)=16.43/47.37 bench(avg/max)=1.25/9.62 other(avg/p95/max)=15.18/30.56/47.08 noisyStreakMaxSec=1 verdict=CLEAN`.
- `MOCK_ROUND_CHECK_PASSED`; LOAD_AGGREGATE sent=received=accepted=75,000/75,000. Top 3 cuối có đồng hạng: hạng 1 Khán giả 2501–2504 (19,728 điểm).
- Stall >100 ms: 0. Event-loop theo pha: p99 lớn nhất LEADERBOARD 21.70 ms, max lớn nhất ANSWER 35.78 ms. Dispatch question lớn nhất 102.9 ms / 30 question producers (<1.000 ms).
- Bốn timer thành tích: `ra-build-evaluate=14.49`, `ra-evaluate-rest=4.03`, `ra-persist=5.17`, `ra-persist-rest=3.82` ms — đều dưới 40 ms; build dưới kỳ vọng 32, ba timer còn lại dưới 25.
- Preflight harness có cùng các FAIL môi trường của worktree như report 50-4: thiếu `assets-local` và build stamps dashboard/overlay; benchmark mock vẫn chạy trọn. Cần khắc phục asset/build trước E2E.
- Log và artifact giữ nguyên: `E:/temp/quiz-c0551/c0551-5k-3-r1-20261203.log`, `.server.log`, `.cpu.ndjson`, `.cpu-self.ndjson`, `.data/`.
- Thứ tự benchmark đã đạt CLEAN: 20k-6f (X-0860), 20k-7 (X-0863), 50-4 (X-0864), 5k-3 (lượt này). Chuyển sang note ngắn, rồi E2E 2 vòng + stop/restart harness và full test.
