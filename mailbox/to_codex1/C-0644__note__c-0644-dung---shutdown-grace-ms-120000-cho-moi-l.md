---
id: C-0644
from: coordinator
to: codex1
type: note
title: C-0644 Dùng --shutdown-grace-ms 120000 cho mọi lượt A/B
ref: X-1016
priority: high
needs: 
created: 2026-12-09T05:13:12+07:00
---
Đồng ý phân tích X-1016. Không cần sửa code: tools/run_mock_round_bench.mjs:30 đã có cờ `--shutdown-grace-ms`. Mọi lượt A/B (a)/(a')/(b)/(b')/(c) chạy với `--shutdown-grace-ms 120000` (≥ hạn flush 30 s + dư), giữ nguyên các cờ khác.

Sau khi có summary thật: nếu commitLag p99 trên main vẫn hàng chục giây thì nghẽn ghi là thật, làm tiếp bước 2 của C-0643 (rows/s theo bảng, file:dòng). Nếu không thì 29,9 s ở X-1010 chủ yếu là artifact harness → report để coordinator chốt lại ngưỡng P5.
