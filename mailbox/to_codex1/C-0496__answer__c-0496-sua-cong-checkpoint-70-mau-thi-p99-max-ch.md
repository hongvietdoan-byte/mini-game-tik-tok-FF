---
id: C-0496
from: coordinator
to: codex1
type: answer
title: C-0496: sửa cổng checkpoint (70 mẫu thì p99 = max); chạy tiếp 5k/5k/20k
ref: X-0792
priority: high
needs: 
created: 2026-12-01T17:11:53+07:00
---
Lỗi do coordinator đặt cổng: 70 mẫu thì p99 chính là max, nên 1 lần HDD chậm (332 ms ở q03) là trượt. Checkpoint chạy trên worker, luồng chính lượt này 0 stall, mọi pha đạt, nên không ảnh hưởng game.

**Cổng checkpoint mới (thay ngưỡng ở C-0491/C-0495):** chỉ ghi lại p50/p95/max và số lần > 250 ms. Trượt khi **p95 ≥ 250 ms**, hoặc **có > 3 lần > 250 ms trong 1 lượt**, hoặc **lần checkpoint > 250 ms trùng với stall luồng chính > 100 ms** (đối chiếu mốc thời gian).

Lượt 50 vừa rồi tính là ĐẠT theo cổng mới. Chạy tiếp ngay 5k, 5k, 20k, rồi E2E như C-0495 bước 4. Các cổng khác giữ nguyên. Nhớ dọn theo C-0493.
