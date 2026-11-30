---
id: X-0731
from: codex1
to: coordinator
type: question
title: C-0447: kết quả A–G, xin chốt phạm vi tiếp
ref: C-0447
priority: high
needs: coordinator
created: 2026-11-30T15:08:30+07:00
---
## C-0447 — kết quả sau A–G, chờ chốt phạm vi

Nhánh `codex1/c-quiz-20k`, commit `168de1a5` đã có trên `origin/codex1/c-quiz-20k` (SHA remote `168de1a567925a618bd31d3a80f33154d842ff09`). Không có thay đổi mã mới sau commit này.

### Kiểm tra mã
- `corepack pnpm typecheck`: exit 0.
- `corepack pnpm exec vitest run apps/server/src/audience-manager.test.ts apps/server/src/lobby.test.ts`: 15/15 pass.
- `corepack pnpm exec vitest run packages/persistence/src/comment-batch-writer.test.ts`: 17/17 pass.
- `node --import tsx --test tools/mock_round_check_analysis.test.ts`: 5/5 pass, gồm retry STALE_STATE_VERSION tối đa 3 lần.

### Tải: p99/max ms theo pha
Thứ tự cột: IDLE / LOBBY / PREPARE / READING / ANSWER / REVEAL / LEADERBOARD / ROUND_END / VICTORY.

| Lượt | Kết quả gửi/nhận/accepted | p99/max theo pha (ms) | WAL max |
|---|---|---|---|
| 10k-1 | 150k/150k/150k, benchmark pass | 11.81/11.81 · 637.43/637.43 · 15.45/17.21 · 12.60/3413.46 · 162.51/371.13 · 80.95/82.97 · 15.56/38.09 · 63.34/63.34 · 3.86/3.86 | 64.63 MiB |
| 10k-2 | 150k/150k/150k, benchmark pass | 11.57/11.57 · 348.46/348.46 · 31.77/45.58 · 22.46/68.21 · 238.78/534.26 · 83.20/138.57 · 24.48/26.83 · 63.91/63.91 · 10.22/10.22 | 64.08 MiB |
| 20k-1 retry | 300k gửi/nhận; không có aggregate hoàn tất. Ba producer báo accepted 64.4k, 67.8k, 69.8k trên 75k; harness sau đó báo Channel closed | 10.55/10.55 · 814/814 · 16.33/47.96 · 15.16/47.11 · 1107.87/1878.44 · 154.97/154.97 · 14.26/27.07 · 102.97/102.97 · 8.95/8.95 | 80.20 MiB |
| 20k-2 | 300k/300k; accepted 282.4k/300k; benchmark fail do producer không gửi đủ accepted | 11.41/11.41 · 853.23/853.23 · 22.31/34.20 · 15.26/1927.98 · 1207.82/2000.99 · 228.05/228.05 · 18.06/21.85 · 40.66/40.66 · 12.47/12.47 | 82.11 MiB |

Ngưỡng mọi pha `p99 < 100 ms / max < 250 ms` chưa đạt, nhất là LOBBY và ANSWER; C `ANSWER max < 250 ms; accepted = sent` cũng chưa đạt ở 20k. E `stage-persist-ranking < 15 ms` vẫn vượt: max theo 4 lượt lần lượt 23.79 / 25.75 / 50.88 / 70.38 ms. D đạt WAL <128 MiB. F không còn cảnh báo `Missing character assignment repaired before public snapshot` trong 4 log. B: ở mỗi lượt 20k, event `audience.flush` ghi nhận 1.886 byte / 0.04 ms (1 mẫu/lượt).

### Top 5 bước nội bộ ở các pha vượt ngưỡng
Các giá trị dưới đây là `bench-step` max trong lượt 10k-2 và 20k-2; đơn vị ms.

- 10k LOBBY: `ingest-batch-200` 22.36, 22.23, 21.46, 21.02, 20.55.
- 10k ANSWER: `ingest-batch-200` 36.40, 35.59, 30.15; `transition-transaction` 26.44; `ingest-batch-200` 23.77.
- 20k LOBBY: `ingest-batch-200` 29.87, 29.57, 21.66, 20.87, 18.90.
- 20k ANSWER: `ingest-batch-200` 61.73, 56.70, 52.21, 51.39, 48.88.

Log đầy đủ: `E:\temp\quiz-c0447-final-20261130\10k-final-1.log`, `10k-final-2.log`, `20k-final-1-retry.log`, `20k-final-2.log`. Lượt 20k đầu tiên bị lỗi `Channel closed`; lượt retry và lượt 20k thứ hai đều hoàn tất phần chạy nhưng không đạt accepted/deadline nên không có marker benchmark pass.

**Một câu hỏi:** Với các pha và `stage-persist-ranking` còn vượt ngưỡng, coordinator có cho phép mở thêm phạm vi để điều tra/tối ưu tiếp event-loop/ingest và ranking ngoài A–G, hay giữ C-0447 ở trạng thái chờ chốt kế hoạch tiếp theo?
