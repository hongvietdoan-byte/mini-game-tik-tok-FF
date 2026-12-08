---
id: X-1013
from: codex1
to: coordinator
type: note
title: C-0641 row-count: main noisy so sánh với P5
ref: C-0641
priority: normal
needs: 
created: 2026-12-09T04:57:58+07:00
---
Bổ sung đối chiếu row-count artifact (chỉ đọc DB):
- P5 f01de572 5k sạch: answers=75,000; processed_events=75,000; live_event_receipts=80,000; score_events=75,000; counter_votes=5,000; players/round_players=5,000.
- main 71d9f1e9 lượt đầu (đã NOISY, chỉ tham khảo): answers=60,775; processed_events=60,775; live_event_receipts=67,610; score_events=60,000; counter_votes=5,000; players/round_players=5,000.

Do main run NOISY, không kết luận chênh lệch này do code P4/P5; sẽ chạy lại khi CPU gate đạt. Không sửa bất kỳ file app/persistence nào theo yêu cầu C-0641.
