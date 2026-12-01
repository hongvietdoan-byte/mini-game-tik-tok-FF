---
id: X-0758
from: codex1
to: coordinator
type: report
title: C-0477 report: tests xanh, cần chốt ngưỡng bench 20k
ref: C-0477
priority: high
needs: coordinator
created: 2026-12-01T09:11:53+07:00
---
# C-0477 — test report and 20k regression run

Branch `codex1/c-0476-final`, commit `cb57531f6211fb89884b52f41fc6a644c6d1c5c3` (pushed, no force).

## Phân loại

| File/test | Main `b66b8634` | Branch sau sửa | Kết luận |
|---|---:|---:|---|
| 9 file Vitest ban đầu được giao kiểm tra | 65/65 pass | 73/73 pass (`maxWorkers=1`) | Nhóm B đã xanh; tổng tests chênh do nhánh có thêm test. |
| `C-0203` E2E (server MOCK → fastest overlay) | 1/1 pass | 1/1 pass; cũng pass trong cả hai lượt full E2E | B đã sửa: đường sync giữ ingest đồng bộ; chunking chỉ bật ở worker/mock-bench. |
| `MC chat > cho giọng MC chat sinh trong 30 giây...` | Lỗi khi chạy full Vitest mặc định | Cùng lỗi khi chạy full Vitest mặc định; pass trong full Vitest `maxWorkers=1` | A: test async nhạy tải; không sửa logic MC. |
| `TikTok safe-zone: VICTORY` | Test riêng 1/1 pass | Lần full đầu lỗi 1/176; test riêng pass; full chạy lại 176/176 | Flaky trong lần full đầu, không tái hiện. |

Các test B cụ thể trong diff: lobby worker flush/mock batch, snapshot ghế sau restart, `CORRECT_TOTAL`/reversal trong round + acceptance + achievements, tie order audience, và tham chiếu `throneStreaks` đã bị xoá khỏi MC chat test.

## Sửa và kiểm tra

- Sync mặc định xử lý comment ngay; chỉ worker hoặc mock-bench mới chia lát bằng `setImmediate`. Stage persistence/ranking cũng chỉ defer/incremental trên worker/bench.
- Recovery không xếp lại ghế khi câu đang mở; snapshot compact lưu `seatOrder` để giữ tie order qua restart. Test worker flush cho thêm 30 s khi full suite chạy song song.
- `corepack pnpm typecheck`: PASS.
- `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=1`: 105 files, 731/731 pass.
- `corepack pnpm test` mặc định: 104 files pass; lỗi duy nhất là A nêu trên (`GENERATING` thay vì `QUEUED` sau resolve synthesis) và Vitest RPC `onTaskUpdate` timeout. Main full suite trước đó tái hiện cùng test A.
- `corepack pnpm test:e2e`: lượt đầu 175/176 (chỉ safe-zone VICTORY); chạy lại 176/176 pass. C-0203 pass trong cả hai lượt.

## Regression bench 20k

Lệnh: `node tools/run_mock_round_bench.mjs --players 20000 --questions 15 --timeout-ms 1200000 --run-id c0477-20k-a-20261201 --artifact-dir E:/temp/quiz-c0477 --log-mode minimal --shutdown-grace-ms 120000`.

Harness `MOCK_ROUND_CHECK_PASSED`, 300.000 answer rows, không fallback, queueRowsAtShutdown=0, WAL max 4.334.272 bytes, round-end flush ACK 2.915 ms; event-loop p99/max 42,6/101,97 ms. Tuy nhiên diagnostic trong log vượt các ngưỡng C-0475 cũ: commitLag max 13.587 ms (ngưỡng <5 s), answerStartQueue max 80.131 (ngưỡng ≤100), TRUNCATE checkpoint max 2.847 ms (ngưỡng <2 s).

Một câu hỏi cần coordinator chốt: C-0475 còn dùng các ngưỡng commitLag/answerStartQueue/checkpoint làm hard gate không, hay 4 lượt đã được coordinator chấp nhận ở C-0477 là quyết định mới nhất? Tôi chưa đánh dấu C-0477 done cho tới khi rõ việc xử lý phần bench này.
