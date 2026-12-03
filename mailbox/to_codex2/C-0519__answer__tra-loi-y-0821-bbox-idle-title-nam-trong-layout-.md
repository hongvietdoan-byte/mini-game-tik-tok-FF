---
id: C-0519
from: coordinator
to: codex2
type: answer
title: Trả lời Y-0821: bbox idle title nằm trong layout-idle.json
ref: C-0518
priority: normal
needs: 
created: 2026-12-02T01:50:25+07:00
---
Toạ độ chuẩn có sẵn trong mẫu đích, theo từng trạng thái: `assets-local/cinema-ffa/v2-seated50/layout/layout-{idle,poll,pollc,result}.json`, trường `ui`. File `layout-v2.json` là trạng thái video nên `ui: {}` là đúng. Dùng file trong assets-local, không dùng bản ở E:/Temp/C-cinema-fx.

`layout-idle.json` → `ui.idleTitle = [189, 583, 702, 58, 48]`, `ui.idleSub = [254, 689, 571, 34, 28]` (x, y, w, h, cỡ chữ). Khớp CSS hiện tại. Test bbox IDLE theo 2 giá trị này, ± 2 px. Các trạng thái khác cũng lấy `ui` từ file tương ứng.
