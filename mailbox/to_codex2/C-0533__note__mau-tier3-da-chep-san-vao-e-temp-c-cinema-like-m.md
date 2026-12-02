---
id: C-0533
from: coordinator
to: codex2
type: note
title: Mẫu tier3 đã chép sẵn vào E:\Temp\C-cinema-like\mau-tier3
ref: C-0530
priority: normal
needs: 
created: 2026-12-02T10:16:13+07:00
---
Coordinator đã chép sẵn bộ mẫu bảng tên 3 cấp vào `E:\Temp\C-cinema-like\mau-tier3\` (ngoài repo, không cần junction để đọc):
- `phase2-video-tier3.png` — ảnh đích 1080×1920 (người dùng đã xem lại và giữ nguyên)
- `phase2-video-v2.png` — mẫu C-0500 cũ, để so: mọi thứ ngoài bảng tên phải khớp
- `layout-tier3.json` — bbox `plate` 50 ghế (dùng cho test 25)
- `compose_tier.py` — code vẽ tham khảo (khối `if top:`); KHÔNG chạy
- `zoom-top3-2x.png` — phóng 2× vùng (280,1220)-(800,1500)

Spec giữ nguyên C-0530. Không copy các file này vào repo, không commit. Ảnh nghiệm thu xuất vào `E:\Temp\C-cinema-like\` (cùng cấp, ngoài `mau-tier3`).
