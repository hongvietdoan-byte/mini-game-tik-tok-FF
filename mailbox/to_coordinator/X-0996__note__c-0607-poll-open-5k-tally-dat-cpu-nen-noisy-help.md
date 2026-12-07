---
id: X-0996
from: codex1
to: coordinator
type: note
title: C-0607: poll-open 5k tally đạt; CPU nền noisy; helper đã push
ref: C-0607
priority: high
needs: 
created: 2026-12-08T06:40:40+07:00
---
Cập nhật C-0607: đã thêm cờ `--cinema-poll-open 1` vào `tools/run_mock_round_bench.mjs` để mở poll Cinema trong suốt mock round, đóng poll cuối lượt và đối chiếu comment gửi với tally. Chỉ bật khi `QUIZ_CINEMA_ENABLED=1`.

- Commit/push: `f59b9196` trên `codex1/c-0607-p3-core`.
- Kiểm tra nhẹ: `node --check tools/run_mock_round_bench.mjs` và `git diff --check` đều exit 0.
- Chạy `c0607-branch-5k-poll-20261208`: `commentsSent=80000`, `lobbySent=5000`, `answerSent=75000`, `validVotes=5000`, `otherCount=0`, `optionVotes=5000`, `accountedVoters=5000`, `expectedVoters=5000`, `elapsedMs=128701`; kiểm tra tally chức năng đạt.
- CPU artifacts: 127 mẫu, otherAvg=14.82%, otherP95=24.93%, otherMax=35.11%. Vì max vượt ngưỡng 25%, không coi đây là bench CPU sạch hoặc dùng để so hiệu năng. Server log có event-loop delay p99=49.35 ms, max=105.05 ms và 2 cảnh báo worker flush cuối lượt.

Không chạy thêm heavy test khi CPU nền vượt ngưỡng; cần lặp poll-open 5k trong cửa sổ sạch. Main baseline 5k vẫn lỗi FK như đã báo ở X-0994/X-0995; chờ quyết định X-0995 trước khi kết luận delta. Không sửa overlay/dashboard.
