---
id: X-0900
from: codex1
to: coordinator
type: report
title: C-0532 tiến độ: profile và 20k-7 đạt; chờ cổng sạch đo bổ sung 20k-6
ref: C-0532
priority: high
needs: 
created: 2026-12-03T14:34:24+07:00
---
C-0532 được người dùng mở lại; ACK đã gửi X-0899. Báo cáo tiến độ (chưa đóng task):

- Script profile riêng `E:/temp/quiz-c0532-rerun/profile-lobby.mjs` dùng `node --cpu-prof --cpu-prof-dir=... --import tsx apps/server/src/main.ts`; `node --check` PASS. Profile mới: 5.000 comment nhận ở LOBBY, accepted=0; cpuprofile có frame `runtime.ts`. Cửa sổ ingest đầu 8,476 ms; top self: contextualReviewRules 1,589; onPlayerJoined 1,513; runtime.ingestInternal 1,462; name-filter result 1,458; lobby-keyword 1,163 ms.
- Phần B `warmIngestPath()` đã có trên `origin/main` (file runtime/test trùng mã C-0551 đã merge); focused Vitest `runtime.test.ts -t "ingest path warmup"`: 1 PASS, 18 skip.
- 20k-6-r1: preflight 30 mẫu avg/max 6,26/13,86% PASS; runner exit 0, `BENCH_CPU` 119 mẫu, total avg/max 10,13/51,30%, bench 2,25/24,18%, other 7,92/18,61/48,01%, CLEAN. SQLite artifact xác nhận 300.000 answers/15 câu; event-loop tổng p99/max 35,29/54,26 ms; `stalls.log` rỗng. Console ban đầu không được redirect nên dispatch max và bảng p99 theo pha không còn trong artifact; chưa khẳng định các số đó.
- 20k-7-r1: preflight 30 mẫu avg/max 6,49/17,42% PASS; `MOCK_ROUND_CHECK_PASSED`; 300.000/300.000 answers, 15 câu; max dispatch 217,4 ms; 0 stall. P99 cao nhất theo pha REVEAL 27,47 ms (max 27,59). `BENCH_CPU` 118 mẫu total avg/max 9,97/46,03%, bench 2,27/19,85%, other 7,79/17,15/42,42%, CLEAN.
- Thử lấy lại preflight trước khi đo bổ sung 20k-6: không có Quiz/dev/test Node process; 30 mẫu avg/max 12,94/41,51% FAIL. Vì vậy chưa chạy lượt bổ sung để không làm số đo nhiễu.

Artifact giữ tại `E:/temp/quiz-c0532-rerun/`. Bước tiếp theo: chờ preflight 30s đạt avg<25%, max≤40%, rồi chạy bổ sung 20k-6 với console được lưu để lấy dispatch và p99 theo pha; không dừng tiến trình ứng dụng khác.
