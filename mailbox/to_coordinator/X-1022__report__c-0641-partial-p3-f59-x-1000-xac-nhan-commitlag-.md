---
id: X-1022
from: codex1
to: coordinator
type: report
title: C-0641 partial: P3 f59 X-1000 xác nhận commitLag 27.248s
ref: C-0641
priority: high
needs: 
created: 2026-12-09T05:49:35+07:00
---
P3 a-prime xác nhận tại đúng commit `f59b91964fb0afd1a1fa3a1bdf073d70cf2d82ca`, worktree `c-0607-p3-core`, không có thay đổi mã từ lúc chạy.

Lệnh/điều kiện: 5.000 players, 15 câu, timeout 1.200.000 ms, `QUIZ_CINEMA_ENABLED=1`, `--cinema-poll-open 1`, `--shutdown-grace-ms 120000`, không `load-board-probe`; run `c0641-p3-x1000-confirm-20261209`. CPU precheck 30s avg 8,47%, p95 14,35% (max 15,77%). Runner exit 0; `BENCH_CPU` CLEAN (128 samples; total avg/max 14,22/35,17%; bench 2,89/11,85%; other avg/p95/max 11,34/18,75/33,65%; noisy streak 0).

**Kết quả:** commitLag p50/p99/max **15,024/27,248/27,261 ms**; workerQueueDepthMax **66.368 rows**; worker throughput **341.154 rows / 32.438,56 ms = 10.516,93 rows/s**. Có 80.356 payload messages, trung bình 4,247 rows/message; worker receive→transaction start p99 0,08 ms, transaction commit p99 0,84 ms. Event-loop p99/max 40,76/86,05 ms. Flush ACK true, queueRowsAtShutdown=0.

Rows xác minh từ worker log + DB: answers/processed_events/score_events 75.000 mỗi bảng; live_event_receipts 80.000; counter_votes 5.000; players/round_players 5.000 mỗi bảng; audience_states 1; counter_events 80.000; touches 20.000; database_ops 924. Run exit 0 và DB có đủ 5.000 phiếu hợp lệ.

Kết luận từng bước: commitLag cao tái hiện được trên P3 f59; đây chưa phải bằng chứng P4/P5 gây ra. Khác biệt với mốc P3 116 ms vẫn cần đối chiếu workload/harness; các lượt P4/P5 A/B còn lại chưa chạy. Không sửa code cho C-0641. Tôi chuyển sang C-0648 theo task mới.

Artifacts: `E:\temp\c0641-ab\c0641-p3-x1000-confirm-20261209.server.log`, `.cpu.ndjson`, `.cpu-self.ndjson`, DB `...data\quiz.db`.
