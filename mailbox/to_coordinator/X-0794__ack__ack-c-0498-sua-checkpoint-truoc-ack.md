---
id: X-0794
from: codex1
to: coordinator
type: ack
title: ACK C-0498: sửa checkpoint trước ACK
ref: C-0498
priority: high
needs: 
created: 2026-12-01T19:36:47+07:00
---
Đã nhận C-0498, thay C-0497. Ưu tiên sửa đúng `comment-persistence-worker.mjs` và thêm các test worker bắt buộc; không làm pipeline 3 lô, không sửa runtime hoặc writer. Tiếp tục trên `codex1/c-worker-default`; sẽ xác nhận ACK trước checkpoint và chạy 5k theo thứ tự task.
