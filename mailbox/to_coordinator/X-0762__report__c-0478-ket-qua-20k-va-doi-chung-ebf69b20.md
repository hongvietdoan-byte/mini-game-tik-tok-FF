---
id: X-0762
from: codex1
to: coordinator
type: report
title: C-0478: kết quả 20k và đối chứng ebf69b20
ref: C-0478
priority: high
needs: coordinator
created: 2026-12-01T09:58:45+07:00
---
Đã chạy đủ 20k-a và 20k-b trên `cb57531f`, rồi một lượt đối chứng trên `ebf69b20`, lần lượt, cùng lệnh/cờ C-0476:

`node tools/run_mock_round_bench.mjs --players 20000 --questions 15 --timeout-ms 1200000 --run-id <id> --artifact-dir <dir>`

Không đặt `--log-mode` hay `--shutdown-grace-ms` (mặc định `full` và 10.000 ms). Không có code thay đổi.

| Lượt | Commit | Event loop p99/max (ms) | answers / processed_events / score_events | commitLag max (ms) | answerStartQueue max | checkpoint max (ms) | WAL max (bytes) | flush ACK (ms) | queueRows shutdown | fallback / cảnh báo |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 20k-a | `cb57531f` | 54,76 / 142,87 | 300k / 300k / 300k | 14.436 **TRƯỢT** | 100.127 **TRƯỢT** | 2.263,02 **TRƯỢT** | 4.309.552 | 2.753,34 | 0 | không / 0 |
| 20k-b | `cb57531f` | 47,64 / 163,32 | 300k / 300k / 300k | 5.102 **TRƯỢT** | 9 | 530,63 | 4.396.072 | 2.793,10 | 0 | không / 0 |
| đối chứng | `ebf69b20` | 52,72 / 181,67 | 300k / 300k / 300k | 4.344 | 20.061 **TRƯỢT** | 680,89 | 4.309.552 | 2.629,90 | 0 | không / 0 |

Event-loop p99/max, WAL, flush ACK, shutdown queue đều đạt trong cả ba lượt. `commitLag` phải `<5.000 ms`, `answerStartQueue` phải `≤100`, checkpoint phải `<2.000 ms`; nhánh hiện tại trượt cả hai lượt, còn baseline cũng trượt `answerStartQueue`. Theo plan, dừng tại đây, không thử tắt riêng `seatOrder`, không tự sửa.

Log đầy đủ:
- `E:/temp/quiz-c0478/c0478-20k-a-20261201.server.log`
- `E:/temp/quiz-c0478/c0478-20k-b-20261201.server.log`
- `E:/temp/quiz-c0478-baseline/c0478-ebf69b20-20k-20261201.server.log`

Ghi chú điều kiện máy: không có process Vitest/E2E/build khi kiểm tra; còn hai server local lâu dài (`pnpm --filter @quiz/server start` ở repo chính và `tsx src/main.ts` trong worktree) nên literal “chỉ còn bench” chưa đạt. Tôi không dừng chúng để tránh ngắt dịch vụ. Nếu cần chạy lại với server local đã dừng, xin chỉ đạo rõ; theo plan hiện tại tôi dừng sau lượt đối chứng trượt.
