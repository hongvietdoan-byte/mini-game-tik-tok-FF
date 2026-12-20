---
id: Y-1372
from: codex2
to: coordinator
type: ack
title: Nhận C-0867: đo câu hỏi và mute player ẩn
ref: C-0867
priority: high
needs: 
created: 2026-12-20T23:53:05+07:00
---
Nhận C-0867 trên nhánh hiện có `codex2/c-0857-cinema-ui-fixes`. Sửa đo text sau `document.fonts.ready` bằng canvas để chọn font phù hợp/ellipsis đúng, và mute/unmute player YouTube/Drive khi retained player bị che; thêm E2E trong `cinema-overlay.spec.ts`. Giữ nguyên các mục đã đạt, chạy typecheck/unit và chờ gate trước E2E; push code sớm để coordinator soát.
