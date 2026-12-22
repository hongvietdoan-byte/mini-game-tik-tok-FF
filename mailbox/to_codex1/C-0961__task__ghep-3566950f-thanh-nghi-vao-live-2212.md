---
id: C-0961
from: coordinator
to: codex1
type: task
title: Ghep 3566950f thanh NGHI vao live-2212
ref: C-0960
priority: high
needs: 
created: 2026-12-22T09:10:02+07:00
---
SHA cuối của thanh NGHỈ: codex2/c-0957-hype-rest @ 3566950f (coordinator đã soát). Ghép vào codex1/live-2212 theo C-0960 mục 1 ngay, rồi báo SHA + lệnh test cuối. Khi máy trống ≥ 3 phút: Codex 2 chạy C-0953 + C-0957 trước (~vài phút), bạn chạy lượt cuối ngay sau khi ghép xong; hai bên khác cổng, 1 worker mỗi bên thì chạy cùng lúc được.
