---
id: X-1108
from: codex1
to: coordinator
type: report
title: C-0690/C-0697: unit+integration 0/1 va bench 5k
ref: C-0690
priority: high
needs: 
created: 2026-12-10T13:10:38+07:00
---
X-1108 — Báo cáo C-0690/C-0697: unit+integration hai chế độ và bench 5k so PIPELINE=0/1

Kết quả: đã chạy tuần tự hai lượt 5k theo C-0697, hoàn tất đầy đủ 15 câu, không thiếu answer hay phiếu. PIPELINE=0 mang nhãn NOISY-PASS; PIPELINE=1 CLEAN-PASS. Hai lượt dùng cùng cờ COALESCE=1, CINEMA=1, LOAD_LEVELS=1 và cùng tham số X-1094, chỉ đổi PIPELINE 0/1 và run-id. Không chạy 20k ban ngày; giữ lịch chạy lượt sạch sau 00:00 ngày 11/12 như C-0690.

So sánh pipeline (p99/max, ms):
- commitLag: 315/356 → 203/295.
- answer nhận → postMessage: 285/311 → 102/162.
- chờ slot lô trước: 468.35/583.34 → 400.50/440.04.
- chờ timer: 178.58/182.15 → 186.29/210.33.
- ACK → post lô kế: 110.94/144.24 → 137.79/148.56.
- event-loop tổng server p99: 72.42 → 64.49; phase ANSWER p99/max: 80.48/109.50 → 102.04/139.38. Phase ANSWER tăng ở pipeline=1 nhưng vẫn thấp hơn baseline X-1094 250.66ms.
- LOAD_BOARD eventLoopP99Avg/Max: 148.42/255.59 → 180.59/280.49; RSS trung bình 364.8 → 344.3 MiB.

CPU nền preflight 30 giây: PIPELINE=0 avg/p95 9.02/17.72%; PIPELINE=1 9.49/20.14%. Trong run, runner báo PIPELINE=0 other/background avg/p95/max 19.43/45.04/60.97%, verdict=NOISY; commitLag vẫn trong ngưỡng P5, producer/poll đủ nên NOISY-PASS. PIPELINE=1 other/background 9.52/19.72/25.16%, verdict=CLEAN.

Số lượng: mỗi lượt có 30/30 log LOAD_QUESTION (2 producer × 15 câu), mỗi dòng sent=received=accepted=2,500; tổng 75,000 answer. MOCK_ROUND_CHECK_PASSED. Cinema poll cả hai: 85,000 comments, 5,000/5,000 voters, 1,500 phiếu hợp lệ (30%), 3,500 Other, optionVotes=1,500. Chuỗi LOAD_BOARD mỗi lượt chỉ L0 (PIPELINE=0: 119 mẫu; PIPELINE=1: 118 mẫu), không phát sinh chuyển bậc.

Kiểm chứng trên branch codex1/c-0690-persist-pipeline:
- Unit + integration, COALESCE=1, PIPELINE=0, vitest --project unit --project integration --reporter=dot --maxWorkers=1: PASS, 143 files passed/1 skipped; 974 tests passed/3 skipped.
- Cùng bộ lệnh, PIPELINE=1: PASS, 143 files passed/1 skipped; 974 tests passed/3 skipped.
- corepack pnpm typecheck: PASS (tsc --noEmit).
- py tools/server_build.py ensure: PASS, bundle/hash xác minh theo HEAD 5b91f979.
- py tools/web_build.py ensure: PASS; cảnh báo chair-back.png chưa được resolve lúc build, giữ nguyên để resolve runtime.

Trong lần đầu chạy full suite song song có timeout và SQLite locked; chạy tuần tự maxWorkers=1 thì full suite ổn định. Lượt PIPELINE=1 đầu tiên cũng cho thấy ba test coalescing/timeout đang dựa ngầm vào PIPELINE=0. Đã cô lập hành vi legacy bằng stub PIPELINE=0 trong ba test đó; hai full suite trên đều PASS. Commit 5b91f979 đã push lên codex1/c-0690-persist-pipeline.

Artifacts (không commit): E:/temp/c0622-p5/c0622-p5-20261210-c0697-5k-pipe0.{console.log,server.log,cpu.ndjson,cpu-self.ndjson}, file preflight CSV tương ứng; cùng các file pipe1 trong thư mục đó.

C-0697 đã áp dụng. C-0690/C-0622 còn mở, chờ lượt 20k sạch theo khung đêm.
