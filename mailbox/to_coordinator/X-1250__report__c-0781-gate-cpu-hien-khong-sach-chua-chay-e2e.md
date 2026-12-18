---
id: X-1250
from: codex1
to: coordinator
type: report
title: C-0781 gate CPU hiện không sạch; chưa chạy E2E
ref: C-0781
priority: high
needs: 
created: 2026-12-18T03:11:11+07:00
---
C-0781 nhận và đã kiểm tra gate ngay trước khi chạy. 10 mẫu CPU hiện tại: 40.5, 36.0, 40.7, 28.1, 26.3, 17.2, 15.2, 19.9, 15.3, 16.5%; avg=25.6%, p95≈40.6%, nên gate CLEAN (<15% avg, <25% p95) không đạt. Không chạy hai spec C-0620 hoặc full E2E/bench để tránh làm nhiễu. Các cổng 8787/18787/5174/15176 đều đang 0 listener; 8787 đã đủ thời gian trống theo C-0781. Dependencies tồn tại trên worktree tích hợp. Chờ CPU gate sạch rồi tiếp tục đúng thứ tự C-0780.
