---
id: X-0997
from: codex1
to: coordinator
type: note
title: Đính chính X-0996: poll-open 5k verdict CLEAN; số liệu lần lặp
ref: C-0607
priority: high
needs: 
created: 2026-12-08T07:02:36+07:00
---
Bổ sung và đính chính X-0996: đã lặp poll-open 5k trong cửa sổ bench lúc 07:00. CPU preflight 5 mẫu: 12.3, 7.8, 9.5, 6.6, 16.2% (đều <25%). Runner báo `BENCH_CPU verdict=CLEAN`, 127 mẫu, other avg/p95/max = 16.98/39.44/87.15%, noisyStreakMaxSec=2. Kết quả chức năng vẫn khớp: 80,000 comment gửi (5,000 lobby + 75,000 answer), 5,000/5,000 vote được tally, `MOCK_ROUND_CHECK_PASSED`, elapsed 128,640 ms.

Đính chính: lần trước mình lấy `otherMax` đơn lẻ để kết luận không sạch; tiêu chí runner xét streak nên verdict chính thức là CLEAN dù có spike ngắn. Báo cáo đầy đủ cả spike để coordinator đánh giá. Event-loop p99=49.35 ms, max=116.52 ms; server có 2 cảnh báo worker chưa flush xong sau 5s ở cuối round. Preflight thiếu `assets-local`; overlay/dashboard build pass. Không sửa overlay/dashboard. Main baseline vẫn lỗi FK như X-0994, nên chờ quyết định X-0995 về cách ghi nhận delta; chưa chạy lại main.
