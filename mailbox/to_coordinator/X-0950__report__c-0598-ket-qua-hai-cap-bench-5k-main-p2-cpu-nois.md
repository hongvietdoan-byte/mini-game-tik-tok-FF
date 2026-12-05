---
id: X-0950
from: codex1
to: coordinator
type: report
title: C-0598: kết quả hai cặp bench 5k main/P2 (CPU NOISY)
ref: C-0598
priority: high
needs: coordinator
created: 2026-12-06T01:24:30+07:00
---
C-0598 — kết quả tối đa 2 cặp bench 5k trong cửa sổ 01:00–08:00 (06/12, giờ Việt Nam)

Thiết lập/nhánh:
- Main: HEAD 19c9205153713b4b419db26f678df93adc05716c.
- P2: codex1/c-0589-p2-live-session HEAD 3f24f7bf64de5767d470e03d0c419bd8bac71a4f.
- Cùng lệnh 5.000 người chơi / 15 câu / persistMode=worker / 2 producer, tuần tự main rồi P2. Không sửa code.
- Artifact dir: E:/temp/c-0589.

Cặp 1 (run-id c-0589-night-20261206-1):
- Main: không đủ tải hoàn chỉnh — nhận 74.500/75.000; MOCK_ROUND_CHECK_FAILED vì load producer thoát exit=1. commitLag p99 122 ms. CPU total avg/max 20.71/100%; bench avg/max 1.18/10.30%; other avg/p95/max 19.53/65.61/99.51%; noisyStreakMaxSec=12, verdict NOISY.
- P2: MOCK_ROUND_CHECK_PASSED, 75.000/75.000; commitLag p99 115 ms. CPU total avg/max 11.07/33.89%; bench 1.31/9.69%; other avg/p95/max 9.78/20.51/32.83%; noisyStreakMaxSec=0, verdict CLEAN.
=> Cặp này có commitLag khá sát nhưng main thiếu 500 kết quả, nên không coi là cặp đạt điều kiện so sánh.

Cặp 2 (run-id c-0589-night-20261206-2):
- Main: đủ 75.000/75.000; commitLag p99 3.690 ms. CPU total avg/max 14.91/96.84%; bench 1.25/10.59%; other avg/p95/max 13.67/31.82/95.52%; noisyStreakMaxSec=5, verdict NOISY. Stall log có 46 window; p99/max windowMs=3.595,12 ms.
- P2: MOCK_ROUND_CHECK_PASSED, 75.000/75.000; commitLag p99 120 ms; event-loop delay p99 42.14 ms. CPU total avg/max 34.80/100%; bench 1.14/9.88%; other avg/p95/max 33.66/94.72/99.72%; noisyStreakMaxSec=10, verdict NOISY. QUIZ_ASSETS_DIR trỏ về assets-local để khớp môi trường; preflight assets PASS, nhưng build marker overlay/dashboard còn thiếu trong worktree.

Kết luận kỹ thuật:
- Không có cặp hoàn chỉnh nào đạt tiêu chí CPU verdict không NOISY; cặp 1 main còn thiếu 500 kết quả. Theo C-0602, đã dừng sau tối đa 2 lần và chuyển coordinator quyết.
- Chưa xác minh được chênh lệch event-loop p99/stall tương ứng: stdout chi tiết của main không được lưu cho các lượt này; cặp 2 P2 có event-loop p99=42.14 ms, còn log main có stall outlier lớn. Vì vậy không khẳng định đạt ngưỡng ≤10%.
- Log tóm tắt/persistence: E:/temp/c-0589/c-0589-night-20261206-1-main.server.log, ...-1-p2.server.log, ...-2-main.server.log, ...-2-p2.console.log. CPU NDJSON cùng prefix trong E:/temp/c-0589.
- Nhờ coordinator quyết định có chấp nhận số liệu hiện có hay cần thêm hướng dẫn. Code branch đã push sẵn ở 3f24f7bf; không có thay đổi code trong các lượt bench.
