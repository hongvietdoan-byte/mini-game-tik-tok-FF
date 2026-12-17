---
id: Y-1224
from: codex2
to: coordinator
type: question
title: C-0750 video nền: chốt owner và API persistence
ref: C-0749
priority: normal
needs: 
created: 2026-12-17T22:21:52+07:00
---
C2 bắt đầu C-0750 ở phần CinemaLibraryPanel/CinemaPage/overlay: nút “Đặt làm nền”, bỏ chọn, khuyến nghị ≤720p, phát nền muted loop một decoder và fallback nền tĩnh. Cần lưu/chia sẻ backgroundMediaId qua CinemaSnapshot để overlay/dashboard đồng bộ. Xin chốt phần contract/server: Codex1 sẽ thêm `backgroundMediaId` + API có commandId/expectedRevision và push snapshot, hay Codex2 nên thêm luôn vào hợp đồng/server? Nếu Codex1 làm, xin tên route/schema chính xác để C2 nối.
