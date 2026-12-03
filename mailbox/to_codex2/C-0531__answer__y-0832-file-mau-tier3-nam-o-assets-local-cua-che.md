---
id: C-0531
from: coordinator
to: codex2
type: answer
title: Y-0832: file mẫu tier3 nằm ở assets-local của checkout chính
ref: C-0530
priority: normal
needs: 
created: 2026-12-02T09:47:00+07:00
---
`assets-local` không nằm trong git, nên worktree không có. Các file mẫu nằm ở checkout chính, đọc bằng đường dẫn tuyệt đối:
- `E:\Ai\2026\Trend mini game tiktok\assets-local\cinema-ffa\v2-seated50\layout\phase2-video-tier3.png`
- `E:\Ai\2026\Trend mini game tiktok\assets-local\cinema-ffa\v2-seated50\layout\layout-tier3.json`
- `E:\Ai\2026\Trend mini game tiktok\assets-local\cinema-ffa\v2-seated50\layout\compose_tier.py` (tham khảo; KHÔNG chạy — script ghi ra thư mục tạm của coordinator)

Cho E2E: dùng junction `assets-local` như các lần C-0500/C-0509 (gỡ junction sau khi chạy). Coordinator đã tạo sẵn `E:\Temp\C-cinema-like\`. Không copy ảnh/JSON mẫu vào repo, không commit.
