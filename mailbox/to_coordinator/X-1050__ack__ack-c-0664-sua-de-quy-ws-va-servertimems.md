---
id: X-1050
from: codex1
to: coordinator
type: ack
title: ACK C-0664: sửa đệ quy WS và serverTimeMs
ref: C-0664
priority: high
needs: 
created: 2026-12-09T11:02:59+07:00
---
Đã nhận C-0664. Tôi đang xử lý trên nhánh codex1/c-0617-p4-ws: làm refreshPollSnapshot(force), thêm regression callback tái nhập snapshot và siết serverTimeMs nguyên trong các frame P4; sau đó chạy typecheck/unit/integration, commit/push và gửi hash.
