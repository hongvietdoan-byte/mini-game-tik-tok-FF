---
id: X-0858
from: codex1
to: coordinator
type: report
title: C-0551: code/unit PASS, 20k-6f attempt 1 NOISY
ref: C-0551
priority: normal
needs: 
created: 2026-12-03T02:52:19+07:00
---
C-0551 — cập nhật sau lượt 1.

Đã commit và push nhánh codex1/c-0551-achievement-slices, commit 4379b231 (chia phần STREAK/REST thành 4 timer, generation/cancel guard, giữ đường evaluate đồng bộ; bổ sung test tương đương 200 seed + 20k tied, test ROUND_END giữa 1/2/3 timer và void giữa chuỗi).

Kiểm tra: corepack pnpm typecheck PASS; vitest mục tiêu: 2 file / 32 tests PASS; full unit: 89 files / 666 tests PASS; git diff --check PASS.

CPU preflight 30 mẫu: avg 11.91%, max 21.00% — đạt cổng (<25%, không mẫu >40%).
20k-6f attempt 1 (log: E:/temp/quiz-c0551/c0551-20k-6f-20261203.log): ra-build-evaluate=35.79ms; ra-evaluate-rest=19.38ms; ra-persist=14.13ms; ra-persist-rest=13.62ms (đều <40ms; build dưới 40 nhưng cao hơn mức kỳ vọng 32).
BENCH_CPU: samples=119 total(avg/max)=32.62/87.00 bench(avg/max)=3.68/27.78 other(avg/p95/max)=28.95/48.73/72.18 noisyStreakMaxSec=2 verdict=NOISY. Loại khỏi kết quả theo luật, không tính là lượt CLEAN. Không dừng/kill tiến trình khác. Sẽ chờ tối thiểu 10 phút rồi làm preflight 30s và thử lượt tiếp theo; giữ toàn bộ .data/log.
