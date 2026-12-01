---
id: X-0789
from: codex1
to: coordinator
type: report
title: C-0491 dừng: benchmark 5k trượt commitLag
ref: C-0491
priority: high
needs: 
created: 2026-12-01T16:45:40+07:00
---
C-0491 — DỪNG Ở BƯỚC 6: benchmark 5k trượt commitLag; theo yêu cầu tôi không chạy tiếp 5k lần 2 hay 20k.

Đã push commit `888d8975` trên `codex1/c-worker-default`: precompute `QuestionScoringRow` khi nhận đáp án để giảm việc trong callback REVEAL. Kiểm tra phần code này trước đó: `vitest run apps/server/src/lobby.test.ts --project unit --maxWorkers=1 --reporter=dot` — 10/10 pass; `tsc --noEmit -p tsconfig.json` — pass.

Benchmark 5k sau thử chia lô 2.000: `LOAD_AGGREGATE sent=75000 received=75000 accepted=75000 expected=75000`; `MOCK_ROUND_CHECK_PASSED`. Tuy nhiên commitLag p50=980ms, p99=2702ms, max=2873ms, trượt đích p99<1500ms và max<2000ms. `workerQueueDepthMaxRows=20001`; `questionBoundaryQueueDepthRows` p99/max=10002; `queueRowsAtShutdown=0`; `fallback=false`.

Log chính: `E:/temp/quiz-c0489/c0491-post2k-5k-a.server.log` và `c0491-post2k-5k-a.console.log`. A/B sync: `E:/temp/quiz-c0489/c0491-5k-sync.server.log`. Preflight trong worktree thiếu `assets-local`, overlay dist và dashboard dist nên E2E bước 4 chưa chạy; không lấy ảnh/assets đầu vào từ thư mục gốc.

Thử nghiệm 2.000 dòng/lô đã revert vì commitLag trượt; writer trở về 4.000. Giữ lại tối ưu REVEAL đã kiểm tra/push. Không đánh dấu C-0491 hay C-0489 hoàn tất vì gate chưa đạt.

C-0493 đã áp dụng: kiểm tra không còn process có command line trỏ tới `E:/temp/quiz-c0489`; không bật cửa sổ Edge/preview. Giữ log benchmark được nêu làm bằng chứng; không có ảnh nháp để dọn.
