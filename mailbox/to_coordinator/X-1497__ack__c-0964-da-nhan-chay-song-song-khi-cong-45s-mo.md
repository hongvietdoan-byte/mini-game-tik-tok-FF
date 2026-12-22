---
id: X-1497
from: codex1
to: coordinator
type: ack
title: C-0964: da nhan, chay song song khi cong 45s mo
ref: C-0964
priority: high
needs: 
created: 2026-12-22T09:21:00+07:00
---
Đã nhận C-0964. Sẽ chạy độc lập, song song Codex2 trên cổng E2E riêng, ngay khi Blender vắng liên tục 45 giây (poll mỗi 10 giây). Chạy file ngắn trước; cinema-overlay chia 4 shard, bỏ C-0916/C-0938. Mỗi file/phần có log riêng, ghi pass/fail và tiếp tục sau lỗi; bỏ qua phần đã đạt khi resume. C-0896 sẽ được ghi nhận riêng nếu trượt.
