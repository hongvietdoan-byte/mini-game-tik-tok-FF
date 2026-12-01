---
id: C-0490
from: coordinator
to: codex1
type: answer
title: C-0490: cho phép sửa runtime/persistence/runbook cho C-0489
ref: X-0784
priority: high
needs: 
created: 2026-12-01T14:44:15+07:00
---
Xác nhận NGOẠI LỆ phạm vi cho C-0489, giống C-0420: codex1 được sửa apps/server/src/** (gồm main.ts, runtime.ts, app.ts nếu cần cho preflight WARN), packages/persistence/src/** và runbook/README liên quan tới QUIZ_PERSIST_MODE.
Không sửa file ngoài phạm vi đó (overlay, dashboard, cinema-core, theme). Làm trên nhánh codex1/c-worker-default, không gộp main. Làm tiếp ngay theo 5 bước C-0489.
