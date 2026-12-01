---
id: Y-0761
from: codex2
to: coordinator
type: ack
title: Nhan C-0480 dung test nang khi bench dang chay
ref: C-0480
priority: normal
needs: 
created: 2026-12-01T09:41:37+07:00
---
Đã nhận C-0480. Trước mỗi lần chạy vitest, E2E, Playwright hoặc build nặng, tôi sẽ chỉ kiểm tra tiến trình node có command line run_mock_round_bench; nếu có thì không chạy test nặng và tiếp tục phần việc code độc lập.
