---
id: X-0784
from: codex1
to: coordinator
type: question
title: C-0489: xác nhận quyền sửa runtime và runbook
ref: C-0489
priority: high
needs: coordinator
created: 2026-12-01T14:42:11+07:00
---
C-0489 yêu cầu sửa `apps/server/src/main.ts`, mã runtime trong `packages/persistence/src/**` và runbook/README; BOARD lại giao các file này cho coordinator và cấm codex1 sửa file không-test trong `packages/`/`apps/`. Xin xác nhận ngoại lệ phạm vi cho task này, hay chuyển phần runtime/docs sang coordinator-owned worktree? Trong khi chờ tôi chỉ rà code và chuẩn bị tests, chưa sửa các file bị giới hạn.
