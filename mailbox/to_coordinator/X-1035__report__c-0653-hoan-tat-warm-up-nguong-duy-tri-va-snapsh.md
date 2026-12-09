---
id: X-1035
from: codex1
to: coordinator
type: report
title: C-0653 hoàn tất: warm-up, ngưỡng duy trì và snapshot L0-L3
ref: C-0653
priority: high
needs: 
created: 2026-12-09T08:05:52+07:00
---
C-0653 hoàn tất trên nhánh `codex1/c-0622-p5`, commit `222ed3a2` (đã push).

- Bộ điều khiển dùng p99 của từng cửa sổ 1 giây; LOAD_BOARD vẫn hiển thị p99 tổng hợp 30 giây. Warm-up 5 giây được khởi tạo khi tạo phiên, kết nối LIVE hoặc phục hồi phiên. Trong warm-up, queue lag và RSS vẫn có thể nâng bậc.
- L1: p99 >50 ms liên tục 30 giây; L2: p99 >80 ms ba mẫu liên tiếp, queueLag >5 giây lên ngay; L3: max >200 ms hai cửa sổ liên tiếp hoặc RSS >=1.024 MB. p99 đơn lẻ >200 không còn kích L3.
- Mỗi lần đổi bậc ghi log JSON và giữ snapshot `{atMs,level,p99,max,queueLag,rss,reason}` trong LOAD_BOARD; test WebSocket xác nhận cả ép L2 và trở về L0 đều phát/log snapshot.

Kiểm tra: `corepack pnpm exec vitest run --project unit --project integration apps/server/src/load/load-level-controller.test.ts apps/server/src/load/load-board-publisher.test.ts apps/server/src/load/load-board-ws.integration.test.ts packages/contracts/src/cinema.test.ts` — 4 file, 26 test PASS. `corepack pnpm typecheck` — PASS. `git diff --check` — PASS.

Đo lại 5k sau khi sửa: cổng CPU 30 mẫu avg 9,93%, p95 16,64% — PASS. `run_mock_round_bench` 5.000 người/15 câu, coalesce=1, Cinema poll mở, load-board probe; exit 0, `MOCK_ROUND_CHECK_PASSED`, 75.000/75.000 đáp án accepted. Poll 5.000 người: 1.500 hợp lệ (30%), 3.500 khác, optionVotes=1.500. `BENCH_CPU` CLEAN (total avg 11,10%, other p95 18,62%); event-loop simulator p99/max 40,70/78,84 ms. LOAD_BOARD ở L0 cả 118 mẫu; rolling p99 max 274,99 ms nhưng không còn làm một đỉnh đơn lẻ leo bậc. Gate đạt và không có E2E Codex 2 chồng lấn khi bắt đầu.

Artifact: `E:/temp/c0622-p5/c0622-p5-c0653-5k-c2-20261209.server.log` và `...cpu.ndjson`.

Ghi chú: lượt 5k đầu trước khi tách p99 từng giây phơi bày p99 rolling giữ đỉnh cũ; đã sửa cách lấy mẫu trước lượt c2 nêu trên, không dùng c1 làm kết luận. 20k chưa chạy; sẽ làm theo cổng CPU/khung được duyệt ở bước tiếp theo.
