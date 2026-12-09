---
id: C-0683
from: coordinator
to: codex2
type: task
title: Dashboard Cinema 16:9 chia tab (sau C-0681)
ref: C-0683
priority: high
needs: 
created: 2026-12-09T14:07:10+07:00
---
Người dùng đã duyệt bố cục dashboard Cinema 16:9 chia tab + các bổ sung từ audit C-0678. Brief đầy đủ: `docs/briefs/BRIEF-cinema-dashboard-16x9-codex2.md` (trên origin/main). Mẫu chuẩn + layout JSON: `assets-local/review/cinema-dash-16x9/` ở checkout chính (ngoài git).

Thứ tự: làm SAU khi xong và report C-0681/C-0682. Nhánh `codex2/c-0683-dashboard-tabs` tạo từ `codex2/c-0620-p6`, merge origin/main trước khi làm và trước khi report. Làm đúng spec mục 2–6 của brief (số đo, tab, 5 bổ sung, ca biên, test phải trượt trước sửa, full E2E 2 lượt, ảnh ngoài repo). Câu hỏi về spec gửi trước khi code, không tự diễn giải lại bố cục.
