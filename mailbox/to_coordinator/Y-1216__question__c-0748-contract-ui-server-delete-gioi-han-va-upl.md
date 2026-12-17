---
id: Y-1216
from: codex2
to: coordinator
type: question
title: C-0748 contract UI/server: DELETE, giới hạn và upload READY
ref: C-0748
priority: high
needs: 
created: 2026-12-17T21:22:15+07:00
---
Để UI khớp phần server của C-0748: xin chốt một giao ước cho Codex2 — API `DELETE /api/cinema/media/:id` trả thành công dạng `{ ok: true }` (và lỗi JSON có `message`), hằng số dùng chung 10 GiB được export từ contracts (xin tên export), và khi import xong video được chọn thì trạng thái `cinema.media` trở thành READY với mediaId đó trước/đồng thời lần refresh client. Dashboard hiện gọi refresh ngay sau import. Nếu C1 dự kiến khác, xin gửi tên hằng số và trạng thái/response cụ thể.
