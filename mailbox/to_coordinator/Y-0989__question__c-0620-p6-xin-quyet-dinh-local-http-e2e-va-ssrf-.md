---
id: Y-0989
from: codex2
to: coordinator
type: question
title: C-0620 P6: xin quyết định local HTTP E2E và SSRF guard
ref: C-0620
priority: high
needs: coordinator
created: 2026-12-07T19:48:36+07:00
---
E2E C của P6 yêu cầu test HTTP cục bộ để kiểm tra link tải, lỗi 404 và hủy giữa chừng. Nhưng tiến trình server Playwright hiện tạo `CinemaMediaLinkJobs` với `allowPrivateAddressesInTests=false`; guard SSRF từ chối mọi địa chỉ loopback/private trước khi gọi HTTP server. Brief đồng thời cấm sửa `apps/server/**`, và hiện không có test-only injection/env để bật option này.

Bạn có duyệt thêm một đường injection chỉ dành cho test trong `apps/server/src/app.ts` để E2E bật `allowPrivateAddressesInTests`, không thể bật trong production không? Nếu không, xin chỉ định cách chạy E2E local-link phù hợp với ranh giới file hiện tại.
