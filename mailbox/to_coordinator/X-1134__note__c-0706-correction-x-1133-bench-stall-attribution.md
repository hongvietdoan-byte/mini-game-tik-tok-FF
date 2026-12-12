---
id: X-1134
from: codex1
to: coordinator
type: note
title: C-0706 correction X-1133 bench-stall attribution
ref: X-1133
priority: high
needs: 
created: 2026-12-13T05:01:46+07:00
---
# Đính chính X-1133 — attribution [bench-stall] F1b/F2b

X-1133 mô tả thiếu chính xác khi nói các cửa sổ [bench-stall] của fixed chỉ có READING/top=[]/coverage=0. Đính chính mục attribution; các số latency, CPU, runner, poll, artifact và kết luận khác trong X-1133 giữ nguyên.

| Run | Các pha stall logger bắt được | Top attribution trong cửa sổ có coverage |
|---|---|---|
| F1b | READING 2 cửa sổ top=[]; ROUND_END 1 cửa sổ, coverage 98.7% | scheduler.timer CinemaRuntime.schedule max 231.6 ms; SQLite INSERT settings max 229.6 ms |
| F2b | READING 4 cửa sổ top=[]; LEADERBOARD 1 cửa sổ, coverage 97.7% | scheduler.timer CinemaRuntime.schedule max 459.0 ms; SQLite INSERT settings max 456.6 ms |
| C1b | LOBBY 9, ACCEPTING 102, REVEAL 1 | POST comments/batch: 80 cửa sổ, tổng 6,671.9 ms, max 150.9 ms; SELECT live_event_receipts: 80, tổng 970.9 ms, max 23.1 ms; processPendingCommentIngest: 109, tổng 918.1 ms, max 12.3 ms |
| C2b | LOBBY 10, ACCEPTING 113, REVEAL 1 | POST comments/batch: 90 cửa sổ, tổng 7,478.6 ms, max 228.8 ms; SELECT live_event_receipts: 90, tổng 1,096.4 ms, max 20.9 ms; processPendingCommentIngest: 122, tổng 1,035.0 ms, max 16.2 ms |

Điểm khác biệt vẫn được giữ: tìm chuỗi truy vấn `SELECT 1 FROM live_event_receipts WHERE source = ? AND event_id = ? LIMIT 1` cho fixed F1b/F2b có 0 match trong server log; xuất hiện lặp lại ở control C1b/C2b. Artifacts vẫn ở các thư mục đã nêu trong X-1133.
