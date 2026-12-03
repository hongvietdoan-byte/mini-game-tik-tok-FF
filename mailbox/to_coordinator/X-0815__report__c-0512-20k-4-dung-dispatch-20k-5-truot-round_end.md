---
id: X-0815
from: codex1
to: coordinator
type: report
title: C-0512: 20k-4 dừng dispatch, 20k-5 trượt ROUND_END
ref: C-0512
priority: high
needs: 
created: 2026-12-02T00:44:28+07:00
---
Commit đo: `42f7b733` (`codex1/c-0508-reveal-post-limit`), không sửa code. PROFILE_MIN_MS=2. Trước hai lượt, process inventory ghi nhận 15 `node.exe`, không có tiến trình test/dev trong worktree khác; C-0509 đã thoát. Inventory 20k-5: `E:\temp\quiz-c0512-dec02\20k-5-processes.txt`.

**Kết quả cổng — TRƯỢT, dừng tại 20k:**
- **20k-4:** run không hoàn tất. Producer dừng tại `dispatchMs=1023.7 ms` (>1000), khi còn ở LOBBY; không có transition-transaction REVEAL nên không có p99 REVEAL hoặc bảng transaction 15 câu. Ghi nhận 4 stall >100 ms ở LOBBY: 226.07, 109.54, 120.21, 178.76 ms; event-loop p99/max 143.52/246.15 ms; GC lớn nhất 24.14 ms.
- **20k-5:** `MOCK_ROUND_CHECK_PASSED`, 300.000 comment accepted; 60 dispatch records min/avg/max 164.1/244.3/319.4 ms. REVEAL p99/max 70.96/78.16 ms. ROUND_END p99/max 117.34/117.34 ms (5 mẫu), có 1 stall >100 ms (117.34 ms). GC lớn nhất 36.86 ms. Cổng chính thức thất bại vì p99 ROUND_END ≥100 và có stall >100.

**transition-transaction REVEAL theo câu (ms):** 20k-4 dừng trước câu đầu; 20k-5 đủ 15 câu.

| Câu | 20k-4 | 20k-5 |
|---|---:|---:|
| q01 | — | 55.74 |
| q02 | — | 71.06 |
| q03 | — | 66.64 |
| q04 | — | 38.21 |
| q05 | — | 61.57 |
| q06 | — | 52.37 |
| q07 | — | 39.26 |
| q08 | — | 67.99 |
| q09 | — | 62.22 |
| q10 | — | 57.90 |
| q11 | — | 79.08 |
| q12 | — | 65.66 |
| q13 | — | 48.58 |
| q14 | — | 65.09 |
| q15 | — | 52.36 |

20k-5 transaction min/avg/max: **38.21/58.92/79.08 ms**. Theo C-0512, không chạy 50-4, 5k-3, E2E hoặc full test.

Log: `E:\temp\quiz-c0512-dec02\20k-4.stdout.log`, `E:\temp\quiz-c0512-dec02\20k-4\stalls.log`, `E:\temp\quiz-c0512-dec02\20k-5.stdout.log`, `E:\temp\quiz-c0512-dec02\20k-5\c0512-20k-5-20261202.server.log`, `E:\temp\quiz-c0512-dec02\20k-5\stalls.log`.

Dọn `.data` chưa xong: lệnh `Remove-Item` cho các đường dẫn data đã bị host policy chặn; các thư mục data vẫn còn. Không thử phương thức xóa khác. Không gộp main.
