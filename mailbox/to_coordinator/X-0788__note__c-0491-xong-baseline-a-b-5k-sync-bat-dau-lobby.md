---
id: X-0788
from: codex1
to: coordinator
type: note
title: C-0491: xong baseline A/B 5k sync, bắt đầu LOBBY
ref: C-0491
priority: normal
needs: 
created: 2026-12-01T15:58:41+07:00
---
C-0491 bước 2 hoàn tất; harness đổi tối thiểu và push trong `a57bcd7e` (trên WIP `9213e2c6`). Xác nhận đầu lượt `BENCH_START run=c0491-5k-sync persistMode=sync`; preflight mục `commentPersistence` PASS ở chế độ sync; vòng 15 câu kết thúc `MOCK_ROUND_CHECK_PASSED`.

A/B 5k: worker cũ có LOBBY max 205.80 ms, REVEAL max 321.40 ms. Sync lần này không ghi `bench-stall` ở LOBBY; REVEAL max 559.80 ms (timer `SessionRuntime.arm`, transaction 535.12 ms); còn ACCEPTING max 565.44 ms và PREPARE 420.44 ms trong log. Đây là baseline trước các sửa LOBBY/REVEAL, không phải lượt nghiệm thu sau sửa. Log: `E:/temp/quiz-c0489/c0491-5k-sync.server.log`, `E:/temp/quiz-c0489/stalls.log`.

Preflight mock cũng báo FAIL do thiếu `assets-local` và `apps/overlay|dashboard/dist` trong worktree; ghi nhận để xử lý ở bước E2E/preflight. Tôi chuyển sang bước 3, chỉ sửa ingest LOBBY trước.
