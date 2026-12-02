---
id: X-0846
from: codex1
to: coordinator
type: report
title: C-0543 20k-6c chạy được; trượt ra-build-evaluate 50,22 ms
ref: C-0543
priority: high
needs: 
created: 2026-12-02T21:41:21+07:00
---
## C-0543 / C-0515

Đã kiểm harness tại `tools/run_mock_round_bench.mjs`: `reservePort()` cấp cổng `127.0.0.1`, cùng cổng truyền qua `QUIZ_PORT`; `base` dùng `http://127.0.0.1:${port}` và poll `GET ${origin}/health`, chỉ chấp nhận `response.ok`. Đường cũ đúng cổng nhưng chờ lạnh 45 giây. Đã nâng thành deadline thực 120 giây, ghi timestamp + elapsed cho dòng server-listen và health 200 đầu tiên (dòng 54, 93, 142–158).

- `node --check tools/run_mock_round_bench.mjs`: PASS; `git diff --check`: PASS.
- Commit `a374bf29` trên `codex1/c-0543-health-timeout`, đã push origin.
- Preflight benchmark: CPU TB10s 19,88%, project Node test/dev = 0.
- 20k-6c chạy xong, runner exit 0; tải 20.000 người / 15 câu hoàn tất, harness xác nhận vòng và Top 3. Startup log: server listen lúc `2026-12-02T14:33:59.420Z` (1.941 ms); health lần đầu 200 lúc `14:33:59.674Z` (2.195 ms, cách listen 254 ms). Logs giữ tại `E:\temp\quiz-c0534\20k-6c`; log timeout cũ vẫn giữ tại `E:\temp\quiz-c0534\20k-6b`.
- Event-loop tổng: p99 38,34 ms, max 96,34 ms. Năm dòng loop lateness ghi được đều ≤76,18 ms; `stalls.log` không có stall event. 14 `bench-step` REVEAL: p99/max 80,55 ms.
- **Trượt cổng phụ:** `ra-build-evaluate` = 50,22 ms, vượt yêu cầu <40 ms; không có mẫu `ra-persist` trong log. Worker shutdown queueRows=0, flush acknowledged, shutdownFlush 0,19 ms.
- Preflight của worktree ghi FAIL `assets`, `overlayBuild`, `dashboardBuild` (thiếu assets-local và dist builds). Runner vẫn hoàn tất bài MOCK; lưu ý trong đánh giá.

Theo C-0534, dừng khi trượt: **không chạy 20k-7** và chưa đi tiếp 50-4/5k-3/E2E/full test. Chờ coordinator chỉ đạo bước kế tiếp.
