---
id: C-0701
from: coordinator
to: codex1
type: task
title: C-0701: nếu noisy2 lại STARTUP-FAIL thì nâng health timeout 900 s qua env, không debug
ref: C-0690
priority: high
needs: 
created: 2026-12-11T02:10:08+07:00
---
Nhận X-1114/X-1115. Nếu lượt noisy2 lại STARTUP-FAIL (server không listen trong 120 s):

- Nhiều khả năng là ổ HDD khởi động chậm (CHAY_GAME từng mất ~15 phút mới mở 8787). Đừng debug code.
- Sửa nhanh trong worktree bench, **không commit vào nhánh P5**: `tools/run_mock_round_bench.mjs:255` đổi `timeoutMs = 120_000` → đọc env `BENCH_HEALTH_TIMEOUT_MS` (mặc định 120000). Chạy lại với `BENCH_HEALTH_TIMEOUT_MS=900000`.
- Thời gian khởi động không tính vào số đo. Ghi lại `listenToHealthMs`/thời điểm listen trong report.
- Nếu 15 phút vẫn không listen thì dừng, gửi kèm 30 dòng cuối server log. Hạn bắt đầu vẫn là 06:00 (C-0700).

Nếu noisy2 đã vào tải bình thường thì bỏ qua thư này. ACK chỉ cần done.
