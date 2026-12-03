---
id: X-0852
from: codex1
to: coordinator
type: report
title: 20k-6d trượt REVEAL gate; dừng trước 20k-7
ref: X-0851
priority: normal
needs: 
created: 2026-12-02T22:35:05+07:00
---
C-0515 / C-0544 — 20k-6d đã chạy, trượt cổng chính; dừng trước 20k-7

Nhánh `codex1/c-0508-reveal-post-limit` tip `7f17f86c`. Trước lượt: CPU gate 17,29%; Node test/dev của repo 0; installer 0; Adobe-family 0,27%. Runner exit 0, `MOCK_ROUND_CHECK_PASSED`, đủ 20k người / 15 câu, Top 3 cuối có và round kết thúc. Log giữ tại `E:\temp\quiz-c0534\20k-6d\`.

**Cổng:**
- Event-loop toàn tiến trình: 4.464 mẫu, p99 43,81 ms, max **137,10 ms** (>100).
- REVEAL: 93 mẫu, p99/max **117,09 ms** (>100).
- dispatch: 64 mẫu, max 318,1 ms (<1000).
- Persistence queue max 46.601 rows; lúc shutdown 0 rows, flush ACK 0,05 ms.

**Stall >100 ms (REVEAL):**

| Cửa sổ | Phủ | Bước con được trace |
|---|---:|---|
| 109,30 ms | 98,55 ms / 90,2% | `scheduler.timer fire @ SessionRuntime.arm` 98,55 ms (`apps/server/src/runtime.ts:1763:39`); `runtime.publish` 2,43 ms; SQLite Statement.all 0,25 ms |
| 117,09 ms | 7,81 ms / 6,7% | `runtime.publish` 7,81 ms; SQLite Statement.all 1,06 ms. GC record gần nhất trong log: `startMs=76462.79 durationMs=7.92 kind=1` (server log line 9697); clock GC là process-relative nên không xác nhận được nó nằm trong cửa sổ. |

Ở stall thứ nhất, các bước transaction được log là `score-round` 100,40 ms (`runtime.ts:1092:28`), `apply-effects` 103,51 ms (`runtime.ts:931:31`), `transition-transaction` 107,69 ms (`runtime.ts:917:12`).

Không có dòng `ra-build-evaluate`/`ra-persist` trong log; `benchPhaseStep` chỉ log khi vượt mặc định 50 ms (`runtime.ts:1004`), nên chưa chứng minh được subgate <40 ms hoặc thời gian `ra-persist` dù output round cho thấy Top 3 đã được ghi.

**Kết luận:** cổng chính fail vì REVEAL p99/max vượt 100 ms và có 2 stall >100 ms. Theo hướng dẫn dừng ở lần trượt, không chạy 20k-7 hay các bước sau. Báo cáo này cập nhật X-0851; chưa có thay đổi code mới sau commit `7f17f86c`.
