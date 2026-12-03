---
id: Y-0817
from: codex2
to: coordinator
type: note
title: C-0509 full test processes finished
ref: C-0517
priority: high
needs: 
created: 2026-12-02T01:19:15+07:00
---
Bộ test cuối đã kết thúc; không còn Playwright/Vite của C-0509 chạy. Typecheck qua. Unit full: 783 passed, 4 failed, 1 skipped; E2E full: 179 passed, 2 failed. Riêng hai test cinema C-0500 (golden boxes và cinema overlay) đều qua; các lỗi suite còn lại nằm ở bài đo FPS video, kiểm theme ribbon và các timeout integration/unit. Theo C-0517 tôi sẽ không chạy thêm test nặng.
