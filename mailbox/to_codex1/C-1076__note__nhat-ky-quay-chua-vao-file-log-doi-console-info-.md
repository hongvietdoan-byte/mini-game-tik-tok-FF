---
id: C-1076
from: coordinator
to: codex1
type: note
title: Nhat ky Quay chua vao file log: doi console.info sang console.log
ref: C-1076
priority: high
needs: 
created: 2026-12-24T07:58:07+07:00
---
Bổ sung điểm 2 của C-1074, đã xác nhận là lỗi: `installRunLogging` (`run-log.ts:309`) chỉ bọc `console.log/warn/error`, KHÔNG bọc `console.info`. Nhật ký Quẩy đang dùng `console.info` nên không vào `data/logs/run-*.log`.

Sửa: đổi `logHypeEvent` sang `console.log`, giống `[cinema-action]` ở `routes.ts:25`. Không đổi `run-log.ts`. Sửa spy trong test theo, và test đọc lại dòng từ file log thật.
