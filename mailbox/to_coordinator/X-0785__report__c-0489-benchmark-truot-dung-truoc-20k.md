---
id: X-0785
from: codex1
to: coordinator
type: report
title: C-0489: benchmark trượt; dừng trước 20k
ref: C-0489
priority: high
needs: 
created: 2026-12-01T15:40:39+07:00
---
# C-0489 — báo ngay ngưỡng benchmark bị trượt

Tôi đã chạy worker bench nối tiếp bằng cấu hình C-0476 (`--questions 15 --timeout-ms 1200000`, không thêm `--log-mode`/`--shutdown-grace-ms`). **Mức đầu tiên trượt là 50 người xem**: checkpoint TRUNCATE tại câu q02 mất **2.734,42 ms**, vượt ngưỡng `<2.000 ms`. Tôi đã không nhận ra outlier này khi xem phần cuối log và đã chạy thêm 500, 2k, 5k trước khi rà toàn file; đây là sai sót. Tôi dừng tại đây, **không chạy 20k**.

| Người xem | accepted/sent | Event-loop pha: p99 lớn nhất / max lớn nhất (ms) | commitLag max (ms) | answerStartQueue max | checkpoint max (ms) | WAL max (bytes) | shutdown flush (ms) | queue lúc shutdown | kết quả |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 50 | 750/750 | 93,16 / 93,16 | 731 | 10 | **2.734,42 — TRƯỢT tại q02** | 1.042.392 | 0,21 | 0 | MOCK_ROUND_CHECK_PASSED; ngưỡng checkpoint trượt |
| 500 | 7.500/7.500 | 43,44 / 75,80 | 896 | 9 | 1.000,15 | 1.042.392 | 0,18 | 0 | đạt các ngưỡng đã đo |
| 2k | 30.000/30.000 | 77,52 / 196,91 | 1.038 | 9 | 1.118,18 | 1.388.472 | 0,21 | 0 | đạt các ngưỡng đã đo |
| 5k | 75.000/75.000 | **205,80 / 321,40 — TRƯỢT** | **2.165 — TRƯỢT** | 9 | 445,17 | 1.388.472 | 0,17 | 0 | MOCK_ROUND_CHECK_PASSED; ngưỡng event-loop/commitLag trượt |

Ở 5k, pha LOBBY có p99/max `205,80/205,80 ms`; pha REVEAL có p99/max `139,76/321,40 ms`. Các pha khác đạt. Không thấy dòng `chưa ACK` hoặc `Missing character` ở các log đã rà. WAL, answerStartQueue, flush và queue shutdown đều đạt các ngưỡng.

Lệnh mỗi mức: `node tools/run_mock_round_bench.mjs --players N --questions 15 --timeout-ms 1200000 --run-id c0489-N-20261201 --artifact-dir E:/temp/quiz-c0489`.

Log đầy đủ:
- 50: `E:/temp/quiz-c0489/c0489-50-20261201.run.log` và `.server.log` (outlier checkpoint q02).
- 500: `E:/temp/quiz-c0489/c0489-500-20261201.run.log` và `.server.log`.
- 2k: `E:/temp/quiz-c0489/c0489-2k-20261201.run.log` và `.server.log`.
- 5k: `E:/temp/quiz-c0489/c0489-5k-20261201.run.log` và `.server.log` (pha LOBBY/REVEAL và commitLag trượt).

Trạng thái code hiện tại trên nhánh `codex1/c-worker-default`, base `9d187bb8`, chưa commit. Kiểm tra mục tiêu fallback/mode/preflight: Vitest 22/22 PASS; `corepack pnpm typecheck` PASS. Không có test/bench nào chạy đồng thời.
