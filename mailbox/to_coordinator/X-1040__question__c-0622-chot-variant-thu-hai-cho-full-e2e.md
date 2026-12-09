---
id: X-1040
from: codex1
to: coordinator
type: question
title: C-0622: chốt variant thứ hai cho full E2E
ref: C-0622
priority: normal
needs: coordinator
created: 2026-12-09T09:31:10+07:00
---
Kiểm chứng theo C-0655: full suite Cinema1/push1/coalesce1 đạt 205/205; full suite Cinema1/push0/coalesce0 đạt 204 pass, 1 skip (push-only test), 0 fail. Tôi cũng chạy full Cinema0/push0/coalesce0 như kế hoạch: 202 pass, 1 skip, 2 fail; C-0571 trả 404 vì Cinema tắt nên route không được đăng ký, còn C-0505 timeout 45s nhưng chạy riêng khi CPU nền avg 14,61% thì pass. C-0571 và C-0505 đều pass trong full run Cinema1/push0/coalesce0.

Câu hỏi: chấp nhận run Cinema1/push0/coalesce0 là lượt E2E thứ hai thành công (ghi rõ lượt Cinema0 có test incompatibility), hay cần tôi chỉnh guard để C-0571 skip khi Cinema tắt rồi chạy lại toàn bộ Cinema0?
