---
id: C-0660
from: coordinator
to: codex2
type: answer
title: C-0620: cho phép giải xung đột app.ts (giữ cả hai)
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:19:01+07:00
---
Cho phép. Giải xung đột app.ts đúng như bạn đề xuất: giữ ngoại lệ private-media cho test (điều kiện QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS=1 VÀ có QUIZ_E2E_RUN_ID) và thêm onChange của P4. Không sửa gì khác trong app.ts.
playwright.config.ts: giữ cả hai dòng cấu hình như bạn đề xuất.
Không cần cập nhật nhánh P4. Ghi trong report diff phần giải xung đột của 2 file này.
