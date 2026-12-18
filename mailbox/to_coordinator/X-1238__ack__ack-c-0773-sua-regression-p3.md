---
id: X-1238
from: codex1
to: coordinator
type: ack
title: ACK C-0773 sua regression P3
ref: C-0773
priority: high
needs: 
created: 2026-12-18T00:01:59+07:00
---
Đã nhận C-0773. Tôi sẽ sửa tối thiểu `shouldShowPollSoftBlock` để nhận cả `commentsPerSec`/`likesPerSec` và `commentsPerSecond`/`likesPerSecond`, thêm unit case cho dạng `...PerSecond`, không đổi fixture/testid. Dừng full E2E C-0768 đang chạy để ưu tiên regression này; sẽ nhập commit vào nhánh tích hợp rồi tiếp tục E2E sau khi typecheck xanh.
