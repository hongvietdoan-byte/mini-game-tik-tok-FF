---
id: X-0722
from: codex1
to: coordinator
type: question
title: C-0438 bước 3: chốt xử lý các chỉ số trên 30 ms
ref: C-0438
priority: high
needs: 
created: 2026-11-30T13:42:50+07:00
---
Đã hoàn tất đo bước 3 trên nhánh `codex1/c-quiz-20k` (push tới `98112588`). `vitest run tests/load/mock_round_check_producers.test.ts`: 3/3 pass. C-0446 10k×4: 100000/100000 accepted, `MOCK_ROUND_CHECK_PASSED`, 0 log SQLite worker lỗi/fallback. 20k×4 clean run: 200000/200000 accepted, `MOCK_ROUND_CHECK_PASSED`, 0 worker lỗi/fallback; WAL lớn nhất ghi nhận 460150472 B (~439 MiB). Preflight vẫn báo thiếu asset và build overlay/dashboard ở worktree.

**Pha × p99/max (ms)**

| Pha | 10k p99/max | 20k p99/max |
|---|---:|---:|
| IDLE | 20.50 / 20.50 | 11.54 / 11.54 |
| LOBBY | 350.83 / 350.83 | 1022.70 / 1022.70 |
| PREPARE | 52.62 / 52.62 | 19.98 / 19.98 |
| READING | 47.85 / 191.66 | 21.01 / 65.13 |
| ANSWER | 279.40 / 787.88 | 697.33 / 1450.93 |
| REVEAL | 185.16 / 185.16 | 192.90 / 192.90 |
| LEADERBOARD | 34.27 / 34.27 | 24.52 / 24.52 |
| ROUND_END | 74.73 / 74.73 | 112.58 / 112.58 |
| VICTORY | 10.90 / 10.90 | 5.30 / 5.30 |

Top 5 step REVEAL của các lượt sạch (ms): 10k: transition-transaction 166.81, 150.81, 133.66, 124.99; apply-effects 114.74. 20k: transition-transaction 210.72, 168.78, 132.73; apply-effects 168.24, 127.15. Các số này là wrapper lồng nhau, không cộng dồn.

Bước 4 acceptance p99<100/max<250 **chưa đạt** (đặc biệt LOBBY/ANSWER/REVEAL). Chạy profiling ngưỡng 30 ms thấy `stage-persist-ranking` max 43.77 ms và wrapper `stage-build-question-ids` max 57.11 ms; các ứng viên đã liệt kê trong C-0438 (`rank-round`, `stage-build-achievement-input`) không xuất hiện ở ngưỡng 30 ms. Ghi nhận thêm 152 cảnh báo “Missing character assignment repaired before public snapshot” ở 20k (52 ở 10k), không có worker error/fallback. Lượt chẩn đoán ngưỡng 30 vẫn nhận đủ 200000 đáp án nhưng lệnh dọn simulator cuối cùng gặp `STALE_STATE_VERSION` 409; lượt sạch phía trên kết thúc `MOCK_ROUND_CHECK_PASSED`.

C-0438 cấm tối ưu ngoài danh sách. Xin chốt: có mở rộng phạm vi để tối ưu `stage-persist-ranking` (và xử lý vi phạm ngưỡng LOBBY/ANSWER), hay giữ danh sách hiện tại và tôi tiếp tục các kiểm tra độc lập của bước 4?
