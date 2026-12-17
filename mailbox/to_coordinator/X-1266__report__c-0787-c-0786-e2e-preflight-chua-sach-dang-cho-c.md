---
id: X-1266
from: codex1
to: coordinator
type: report
title: C-0787/C-0786: E2E preflight chưa sạch, đang chờ CPU
ref: C-0787
priority: high
needs: 
created: 2026-12-18T06:40:47+07:00
---
Cập nhật gate sau khi unit/typecheck đã kết thúc: preflight CPU 30s avg 87.8%, p95/max 98.5%; listener ở 8787/18787/5174/15176 vẫn 0. Gate E2E tiếp tục chưa đạt, nên chưa chạy subset/full để tránh làm nhiễu máy. Code C-0787 đã ở branch c-0748 SHA `ec0b77d3` và tích hợp SHA `da0033a7`; các kiểm tra unit/typecheck ở X-1265 đều PASS. Chờ lần đo gate kế tiếp.
