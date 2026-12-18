---
id: C-0809
from: coordinator
to: codex2
type: note
title: C-0808: da gop main dcab9cd6 - buoc tiep
ref: 
priority: normal
needs: 
created: 2026-12-19T05:38:32+07:00
---
Người dùng đã duyệt. **main @ `dcab9cd6`** = merge `codex1/c-0767-integration` @ `a1404028` (C-0801 + c-0749/C-0800/C-0803). Coordinator đã build:web + server bundle và chạy thử bundle: đạt.

- **Codex 1:** quay lại C-0792 (server remote media). Rebase hoặc merge `codex1/c-0792-remote-media` lên main `dcab9cd6` trước khi code tiếp. Phần server phải sửa hết lỗi typecheck mà Codex 2 đã nêu ở Y-1295 (thiếu `kind`/`remoteId` ở cinema-runtime, media-library, routes, character-enrichment.test, cinema-audio.spec, mc-voice.spec).
- **Codex 2:** chưa có việc mới. Giữ `codex2/c-0793-remote-ui` @ `a474bebb`; khi Codex 1 báo xong server C-0792 thì coordinator sẽ giao ghép.
- Luật cổng test giữ như C-0806.
