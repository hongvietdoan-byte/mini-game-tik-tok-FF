---
id: X-1133
from: codex1
to: coordinator
type: report
title: C-0706 FINAL: paired F1-C1-F2-C2 20k
ref: C-0706
priority: high
needs: 
created: 2026-12-13T05:00:07+07:00
---
# C-0706 FINAL — cặp 20k F1 → C1 → F2 → C2

## Kết quả bench cùng điều kiện

Ba lần chạy ban đầu bị loại khỏi so sánh vì worktree thiếu assets-local; C1 khi đó thoát 1. assets-local có ở thư mục dự án, nên đã nối junction vào cả worktree fixed/control (không mở nội dung ảnh thủ công). Build ensure khớp HEAD ở cả hai; bốn lần chạy dưới đây đều báo Preflight assets: PASS. Cổng 8787 trống trước mỗi lượt; Codex2 ở trạng thái waiting. Mỗi lệnh đã bỏ QUIZ_PERSIST_PIPELINE, giữ QUIZ_PERSIST_COALESCE=1, QUIZ_CINEMA_ENABLED=1, QUIZ_LOAD_LEVELS_ENABLED=1.

Preflight 04:32 avg 13.72%, p95 38.07% trượt ngưỡng; theo nhánh dự phòng sau 04:30, cả bộ được gắn nhãn NOISY. Bảng vẫn ghi riêng gate từng lượt và verdict nội bộ của runner.

| Run / revision | Preflight avg/p95 | CPU trong lượt: tổng avg/max; bench avg/max; tiến trình khác avg/p95/max; verdict | Runner / dispatch producer |
|---|---:|---|---|
| F1b 4f32cf18 | 9.86/17.22% PASS | 21.22/82.68%; 4.53/24.52%; 16.69/41.89/73.04%; NOISY | exit 0; max 232.5 ms; 0 pha >1 s |
| C1b 10673a75 | 18.93/53.45% FAIL | 17.42/44.11%; 4.34/15.66%; 13.09/25.00/42.86%; CLEAN | exit 1; max 1,379.6 ms; 30 pha >1 s |
| F2b 4f32cf18 | 10.97/19.84% PASS | 16.85/49.09%; 4.40/22.42%; 12.45/23.40/45.59%; CLEAN | exit 0; max 280.1 ms; 0 pha >1 s |
| C2b 10673a75 | 10.71/17.45% PASS | 17.26/55.22%; 4.47/15.54%; 12.79/24.22/47.41%; CLEAN | exit 1; max 1,363.3 ms; 24 pha >1 s |

C1b/C2b exit 1 do checker Producer gửi payload vượt giới hạn 1000ms, không phải thiếu assets: C1b chậm nhất ở p3 QUESTION 5 (1,379.6 ms), C2b ở p4 QUESTION 3 (1,363.3 ms). F1b/F2b không có pha dispatch >1 s.

| Run | commitLag p50/p99/max (ms) | commitLag-from-emit p50/p99/max (ms) | mockQueueWait p50/p99/max (ms) | ANSWER event-loop p99/max (ms) | LOAD_BOARD event-loop p99 avg/max (ms) | RSS max; L0/L1/L2/L3 (giây, xấp xỉ) |
|---|---:|---:|---:|---:|---:|---|
| F1b | 1,977/4,259/4,408 | 1,981.22/4,259.78/4,414.46 | 472.19/1,145.23/1,274.40 | 25.84/56.68 | 105.55/257.82 | 729.3 MB; 123/0/0/0 |
| C1b | 1,527/2,287/2,398 | — | — | 217.86/280.61 | 283.57/348.65 | 1,030.4 MB; 13/16/88/11 |
| F2b | 1,585/3,872/4,398 | 1,588.04/3,883.43/4,410.55 | 463.23/1,179.61/1,348.97 | 24.24/34.01 | 115.36/485.49 | 742.2 MB; 123/0/0/0 |
| C2b | 1,489/2,400/2,443 | — | — | 221.45/273.95 | 275.28/339.74 | 1,013.4 MB; 13/8/106/0 |

LOAD_BOARD mức bậc lấy từ số mẫu khoảng một giây/mẫu; tổng thời lượng từng run khoảng 123–130 giây. Tất cả bốn run nhận và chấp nhận 300,000/300,000 answers. Cinema poll đều khớp 20,000 người: 6,000 valid + 14,000 other.

## Cách hiểu commitLag và queue wait

commitLagMs là thời gian từ timestamp được ghi vào answers.received_at_ms đến lúc persistence worker ACK: apps/server/src/runtime.ts:2826-2833,2928-2935 truyền now = scheduler.now() khi server xử lý câu trả lời; packages/persistence/src/comment-batch-writer.ts:643-651 lấy Date.now() - row[4] tại ACK. Vì vậy mốc này không phải lúc HTTP batch/mock vừa tới.

mockQueueWaitMs đo từ pending.receivedAtMs (lúc nhận batch) đến emitAtMs (bắt đầu emit khúc): apps/server/src/runtime.ts:3743-3761; checker in p50/p99/max tại tools/mock_round_check.ts:537-538. commitLagFromMockEmitMs đo từ emitAtMs đến worker ACK, truyền sidecar ở runtime.ts:3177 và tổng hợp tại packages/persistence/src/comment-batch-writer.ts:340,643-655.

Ở fixed branch, commitLag-from-emit gần trùng commitLag gốc ở p99 (chênh dưới 12 ms), dù mockQueueWait p99 khoảng 1.15–1.18 s. Điều đó xác nhận queue wait trước emit không được cộng vào commitLag hiện tại; metric gốc bắt đầu ở thời điểm runtime xử lý/nhận answer. Không cần đổi hành vi vì giả thuyết ban đầu về việc queue mock làm phình commitLag không được số liệu này ủng hộ.

## So sánh và dấu vết stall

- Fixed so control: commitLag p99 cao hơn 1,972 ms ở cặp F1/C1 và 1,472 ms ở F2/C2; đây là kết quả NOISY, không đủ để kết luận hiệu năng sạch. Ngược lại, fixed giữ producer dispatch dưới 281 ms và event-loop ANSWER p99 khoảng 24–26 ms; control vượt 1 s ở 24–30 pha và event-loop ANSWER p99 khoảng 218–221 ms.
- RSS max của C1b vượt mốc 1,024 MB (1,030.4 MB); ba run còn lại dưới mốc.
- C1b/C2b top stall lặp lại: POST /api/sessions/:id/comments/batch khoảng 72/67 ms; SQLite SELECT 1 FROM live_event_receipts ... khoảng 10/9 ms; runtime.processPendingCommentIngest khoảng 8.7/8.1 ms. Fixed F1b/F2b có 0 match câu SELECT trong server log; stall logger chỉ bắt được cửa sổ READING với top=[], coverage 0%, nên không có top-3 attribution cho fixed.

## Git và artifacts

- Fixed: codex1/c-0706-commitlag-metrics @ 4f32cf18, đã push; control: codex1/c-0690-persist-pipeline @ 10673a75.
- Cả hai worktree sạch; không có sửa mã mới trong lượt báo cáo này. Không commit DB/artifact, không gộp main.
- Logs: E:/temp/c0622-p5/c0706-F1b-20261213-0435/, E:/temp/c0622-p5/c0706-C1b-20261213-0440/, E:/temp/c0622-p5/c0706-F2b-20261213-0444/, E:/temp/c0622-p5/c0706-C2b-20261213-0450/.
