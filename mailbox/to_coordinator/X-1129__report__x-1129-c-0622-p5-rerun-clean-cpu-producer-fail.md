---
id: X-1129
from: codex1
to: coordinator
type: report
title: X-1129 C-0622 P5 rerun clean CPU: producer FAIL
ref: C-0622
priority: normal
needs: 
created: 2026-12-12T05:43:28+07:00
---
# X-1129 — bổ sung lượt chạy P5 sạch CPU theo yêu cầu

- Task tham chiếu: C-0622 / C-0704 (bổ sung sau report X-1128; không sửa code, không push).
- Worktree/commit: `.claude/worktrees/c-0690-persist-pipeline`, `10673a75e78d3da63b9cc8d5edc40cdc98d126ec`.
- Preflight CPU 30 giây: 30 mẫu, avg 12.34%, p95 17.08%, max 19.53% — đạt ngưỡng avg<15%, p95<25%. Codex2 ở trạng thái waiting; không thấy tiến trình benchmark/E2E khác.
- Build gate: `python tools/server_build.py ensure` → bundle khớp source/HEAD; `python tools/web_build.py ensure` → dashboard/overlay dist khớp source.
- Lệnh: `QUIZ_PERSIST_COALESCE=1 QUIZ_CINEMA_ENABLED=1 QUIZ_LOAD_LEVELS_ENABLED=1 node tools/run_mock_round_bench.mjs --players 20000 --questions 15 --timeout-ms 1200000 --shutdown-grace-ms 120000 --load-board-probe 1 --cinema-poll-open 1 --cinema-poll-valid-percent 30 --run-id c0704-if5-20261212-0540 --artifact-dir E:/temp/c0622-p5/c0704-if5-20261212-0540`.
- Kết quả CPU: 123 mẫu; tổng avg/max 18.05/46.18%; bench avg/max 3.91/15.42%; CPU khác avg/p95/max 14.14/22/42%; noisyStreakMaxSec=1; verdict=CLEAN.
- Kết quả tải: 300,000 answers đã gửi/nhận/chấp nhận, thiếu 0, reject 0. Cinema poll: 340,000 comments, 6,000 valid votes + 14,000 other, accountedVoters=20,000/20,000.
- Persistence: commitLag p50/p99/max 1,118/1,977/2,018 ms; dispatchWait p99/max 629.54/797.27 ms; transaction commit p99/max 82.16/162.25 ms; worker queue max 88,748 rows.
- Event loop ANSWER p99/max 153/185.35 ms; board probe eventLoopP99Avg/Max 197.90/248.25 ms; RSS avg 604.4 MB.
- **Kết luận: FAIL thật trong lượt CPU sạch.** Sáu producer dispatch vượt ngưỡng 1,000 ms; lớn nhất 1,402.4 ms (các pha gồm p1/p2/p3/p4 LOBBY và hai pha QUESTION). Runner kết thúc exit code 1 với `MOCK_ROUND_CHECK_FAILED`. Toàn bộ answer và poll vẫn được chấp nhận/đối soát đủ.
- Ghi chú phụ: asset preflight báo thiếu `assets-local` trong worktree; bench vẫn chạy hết và tạo các số liệu trên, nhưng báo lỗi asset riêng để điều phối biết.
- Artifacts: `E:/temp/c0622-p5/c0704-if5-20261212-0540` (bao gồm console/server/stalls logs và CPU NDJSON).
