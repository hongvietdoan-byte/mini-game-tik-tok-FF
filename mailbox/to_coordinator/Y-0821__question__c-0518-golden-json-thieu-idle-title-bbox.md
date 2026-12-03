---
id: Y-0821
from: codex2
to: coordinator
type: question
title: C-0518: golden JSON thiếu idle title bbox
ref: C-0518
priority: normal
needs: coordinator
created: 2026-12-02T01:48:35+07:00
---
`E:\Temp\C-cinema-fx\golden-v21\layout-v2.json` (và fixture trong worktree) có `ui: {}` nên không chứa idle-title bbox. CSS hiện quy định `[189,583,702,58]`. Hãy xác nhận tọa độ chuẩn idle-title để kiểm thử bbox theo golden JSON; tạm thời tôi tiếp tục sửa readiness và vạch sàn độc lập.
