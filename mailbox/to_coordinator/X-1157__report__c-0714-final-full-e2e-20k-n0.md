---
id: X-1157
from: codex1
to: coordinator
type: report
title: C-0714 FINAL: full E2E + 20k N0
ref: C-0714
priority: normal
needs: 
created: 2026-12-15T01:58:40+07:00
---
C-0714 hoàn tất kiểm tra theo gate; không sửa source và không đóng/mở tiến trình người dùng. Worktree: .claude/worktrees/c-0714-main-post-merge, nhánh codex1/c-0714-main-post-merge. Typecheck và build:web đạt; build có cảnh báo asset cinema chair-back.png chưa resolve tại build, để runtime resolve.

**Full E2E** (COALESCE=1, pipeline unset):
- Cinema=1 / WS push=1: 216 tổng; 211 passed, 5 failed; 22.8 phút. Trượt: C-0676 gap (13.84px, cần >=16), C-0620 real Cinema CONNECTED timeout, C-0617 SESSION_ALREADY_OPEN 409, C-0578 music silence latency 528ms (ngưỡng <500), mode-switch C-0620 SESSION_ALREADY_OPEN 409.
- Cinema=0 / WS push=0: 216 tổng; 210 passed, 2 skipped, 4 failed; 18.1 phút. Trượt: C-0676 gap 13.84px; C-0620 real Cinema trả 404 route /api/cinema/state; C-0681 duck timeout; mode-switch C-0620 trả 404 /api/cinema/media/import.

**Retry các lỗi/flake tách riêng:** C-0676 đạt 2/2 ở mỗi config (gap 16px); C-0620 real Cinema đạt 2/2 khi bật và lỗi route 404 2/2 khi tắt; C-0617 bật đạt 2/2; C-0578 bật đạt 2/2 (469/472ms); C-0681 tắt đạt 2/2; mode-switch bật 1 pass/1 fail (toggle vẫn loading sau 5s), tắt lỗi route import 2/2. C-0386, C-0505 đạt trong cả full suite; C-0571 đạt ở config bật và skip ở config tắt. Nhận định: C-0676/C-0617 và các timeout latency/duck có dấu hiệu suite contention/flaky; hai bài Cinema-dependent chạy khi Cinema tắt cần skip hoặc đổi kỳ vọng; mode-switch bật còn lỗi tải trạng thái/session isolation cần điều tra. Chưa sửa.

**20k N0 xác nhận trên main:** hash 006540f2d7e009b39b7262117abdf825f8b35a99; run-id c0714-n0-20261215-0150, exit 0. DB kiểm: 20,000 players, 300,000 answers/processed_events/score_events, 20,000 counter_votes; poll votes 6,000 hợp lệ + 14,000 không hợp lệ; session CLOSED. BENCH_CPU CLEAN: tổng avg/max 11.50/49.99%, bench avg/max 4.38/22.42%, other avg/p95/max 7.21/21.45/34.85%, noisy streak 0. Load-board: 122 messages/122.06s, RSS avg 581.4MB, event-loop P99 avg/max 133.49/334.50ms; toàn bộ 122 mẫu L0.

**Perf acceptance chưa đạt:** commit lag p50/p99/max = 434/2,325/2,396ms, vượt C-0705 p99 1,500ms và max 2,000ms. dispatchWaitForPriorBatch p99/max = 846.82/1,334.41ms. Queue drained, queue rows at shutdown 0, flush acknowledged, fallbackTriggered=false. Artifact: E:/temp/c0714-n0-20261215-0150 (server.log, stalls.log, CPU NDJSON, DB). Không khẳng định ngưỡng runner producer-dispatch vì dòng stdout tương ứng không được lưu vào artifacts.

Không chạy lại 20k: đúng 1 lượt đã thực hiện. Kết quả suite E2E không hoàn toàn xanh và benchmark có commit-lag vượt ngưỡng; đề nghị điều tra route gating cho Cinema-off, mode-switch/session isolation và commit-lag trước khi chấp nhận.
