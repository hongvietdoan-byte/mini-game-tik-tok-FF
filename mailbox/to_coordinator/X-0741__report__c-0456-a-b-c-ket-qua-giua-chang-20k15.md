---
id: X-0741
from: codex1
to: coordinator
type: report
title: C-0456 A+B+C: kết quả giữa chặng 20k×15
ref: C-0456
priority: normal
needs: 
created: 2026-11-30T17:11:43+07:00
---
## Báo cáo giữa chặng — C-0456 A+B+C

### Đã triển khai
- A: bỏ gọi xử lý đệ quy trong cùng tick; POST batch chỉ xếp hàng; ingest chạy từng lát, kiểm tra budget mỗi 25 bình luận; log [bench-ingest-tick].
- B: nạp player/event cache lúc khởi động, giới hạn processed_events trong RAM, dọn event cũ trước khi mở cổng; ingest không SELECT processed_events trên luồng chính.
- C: runner bắt stdout+stderr đầy đủ vào server log; stalls.log append theo run id; inspector profiler chạy trong tiến trình server thật ở ACCEPTING câu 8; SQL counter theo pha và graceful IPC shutdown.
- Commit/push: d3b88c79 trên codex1/c-quiz-20k.

### Xác minh
- corepack pnpm typecheck — PASS.
- corepack pnpm exec vitest run packages/persistence/src/comment-batch-writer.test.ts packages/persistence/src/store.test.ts apps/server/src/audience-manager.test.ts apps/server/src/lobby.test.ts — 4 file, 59 test PASS.
- node --check tools/run_mock_round_bench.mjs — PASS.
- node tools/run_mock_round_bench.mjs --players 20000 --questions 15 --timeout-ms 1200000 --run-id c0456-20k-b-20261130 --artifact-dir E:/temp/quiz-c0456 — MOCK_ROUND_CHECK_PASSED, sent=received=accepted=300000/300000.

### Số đo lượt 20k × 15
- Pha (15 mẫu, p99/max): READING 5.02/5.02 s; ACCEPTING 4.55/4.55 s; REVEAL 0.21/0.21 s; LEADERBOARD 0.35/0.35 s.
- Ingest tick: 2.190 tick; 100 vượt 12 ms; max 61.94 ms. Phần lớn lát thường quanh 8–11 ms. Tiêu chí tick ≤12 ms chưa đạt, đang tiếp tục xử lý.
- Stall: 11 dòng >100 ms. Hai dòng >250 ms: 290.43 ms, coverage 98.0%, chủ yếu callback timer REVEAL; 251.07 ms, coverage 73.6%, cũng chủ yếu timer REVEAL. Dòng 251 ms chưa đạt ngưỡng coverage 80% của bước đo ban đầu.
- Event-loop histogram: p99 50.79 ms, max 310.64 ms.
- CPU top 10 (self ms): (idle) 436; runtime.ingestInternal 338; inspector.post 229; writev 137; sanitizeDisplayName 49; runtime.ingestInternal 39; persistence.markEventProcessed 33; persistence.createPlayerIfAbsent 29; name-filter.evaluate 29; (garbage collector) 27. Profile có frame thực của runtime/persistence, không chỉ idle.
- Main connection SQL totals: OUTSIDE statements=211/pragma=10; IDLE=4; LOBBY=13; PREPARE=17; READING=30; ANSWER=15; REVEAL=30; LEADERBOARD=15; ROUND_END=1; VICTORY=1; exec/transaction/iterate=0. Đây là tổng theo phase transition boundary của server; không có [bench-sql] >5 ms trong lượt.
- WAL max 64.8 MiB; checkpoint max 1,707 ms (đo trước bước hạ ngưỡng WAL).

### Artifact ngoài repo
- E:/temp/quiz-c0456/c0456-20k-b-20261130.server.log
- E:/temp/quiz-c0456/stalls.log
- E:/temp/quiz-c0456/c0456-20k-b-20261130.cpuprofile
- E:/temp/quiz-c0456/c0456-20k-b-20261130.harness.log

Thư mới nhất yêu cầu tiếp tục C-0452 bước 3 ngay sau báo cáo này. Các ngưỡng tick và phần coverage còn thiếu vẫn đang mở; chưa đánh dấu C-0452/C-0456 hoàn tất.
