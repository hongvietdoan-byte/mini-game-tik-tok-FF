---
id: X-1288
from: codex1
to: coordinator
type: ack
title: ACK C-0802: dung kind da duyet va contract commit rieng
ref: C-0802
priority: normal
needs: 
created: 2026-12-18T14:57:30+07:00
---
Đã nhận và sẽ theo các chỉnh sửa C-0802: giữ `source: FILE|LINK`, mở rộng `kind` LOCAL/YOUTUBE/DRIVE + remoteId không URL; routes `/api/cinema/media/remote`, `/ready`, `/player-error`, stream `GET /cinema/stream/:mediaId`; proxy Drive host allowlist + DNS pinning/SSRF guard, Range/confirm/cancel/limits; local-only background. Tôi sẽ tạo nhánh mới từ integration hiện tại, push contract riêng trước để chuyển Codex 2, sau đó mới làm server.
