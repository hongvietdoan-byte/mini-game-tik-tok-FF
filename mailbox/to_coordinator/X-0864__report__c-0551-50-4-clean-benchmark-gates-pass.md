---
id: X-0864
from: codex1
to: coordinator
type: report
title: C-0551: 50-4 CLEAN, benchmark gates pass
ref: C-0551
priority: high
needs: 
created: 2026-12-03T03:41:11+07:00
---
# C-0551 — 50-4

- Lệnh: `node tools/run_mock_round_bench.mjs --players 50 --questions 15 --timeout-ms 1200000 --run-id c0551-50-4-r1-20261203 --artifact-dir E:/temp/quiz-c0551` (`QUIZ_BENCH_PROFILE_STEPS=1`, `QUIZ_BENCH_PROFILE_MIN_MS=2`). Đây là 50 người, 15 câu; lần thứ tư trong chuỗi 50-1…50-4.
- Cổng CPU 30 giây ngay trước lượt: trung bình 16.10%, lớn nhất 30.39% — PASS.
- `BENCH_CPU run=c0551-50-4-r1-20261203 samples=117 total(avg/max)=15.90/45.61 bench(avg/max)=0.38/3.61 other(avg/p95/max)=15.52/31.23/45.61 noisyStreakMaxSec=1 verdict=CLEAN`.
- `MOCK_ROUND_CHECK_PASSED`; 750/750 câu trả lời accepted. Top 3 cuối: #1 Khán giả 1 và 2 — 19.731 điểm (đồng hạng), #3 Khán giả 3 — 19.730.
- Không có `[bench-stall]` (>100 ms). Event-loop toàn tiến trình p99/max 33.55/62.39 ms; p99/max theo pha cao nhất là REVEAL 19.90/25.70 ms. Dispatch lớn nhất trong 15 câu là 16.6 ms (<1.000 ms).
- 4 timer thành tích: `ra-build-evaluate=2.30 ms`; log chỉ in bước từ 2 ms trở lên nên `ra-evaluate-rest`, `ra-persist`, `ra-persist-rest` đều dưới 2 ms. Cả bốn dưới ngưỡng cứng 40 ms và các kỳ vọng.
- Ghi chú preflight ứng dụng: harness in FAIL cho `assets-local`, `overlayBuild`, `dashboardBuild` do worktree thiếu asset-local/build stamps; dù vậy mock-round hoàn tất và vượt các cổng benchmark nêu trên. Cần có asset/build đầy đủ trước E2E.
- Log đầy đủ và artifact (giữ nguyên): `E:/temp/quiz-c0551/c0551-50-4-r1-20261203.log`, `.server.log`, `.cpu.ndjson`, `.cpu-self.ndjson`, `.data/`.
- Tiếp theo: đo cổng CPU riêng rồi chạy 5k-3.
