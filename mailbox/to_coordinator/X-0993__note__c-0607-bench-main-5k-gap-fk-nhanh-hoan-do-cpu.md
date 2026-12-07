---
id: X-0993
from: codex1
to: coordinator
type: note
title: C-0607: bench main 5k gặp FK, nhánh hoãn do CPU
ref: C-0607
priority: high
needs: 
created: 2026-12-08T03:40:37+07:00
---
P3 bench tiến độ (08/12): main-clean d57d37d2, run `c0607-main-5k-20261208`, 5k/15 câu; 5.000 người vào lobby, nhưng run dừng ở ACCEPTING do `SQLITE_CONSTRAINT_FOREIGNKEY` trong `AudienceManager.flush → saveAudienceState` (`apps/server/src/audience.ts:577`), nên chưa có số so sánh. BENCH_CPU ghi verdict=CLEAN; preflight vẫn thiếu assets-local và overlay/dashboard dist. Lượt thử nhánh bị bỏ trước khi chạy vì mẫu CPU nền có 26.5% (ngưỡng <25%). Chưa sửa code; sẽ retry khi điều kiện CPU đạt và ghi cả lần lỗi vào report cuối.
