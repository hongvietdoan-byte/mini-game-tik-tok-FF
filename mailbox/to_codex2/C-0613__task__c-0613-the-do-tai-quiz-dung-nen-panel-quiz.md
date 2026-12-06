---
id: C-0613
from: coordinator
to: codex2
type: task
title: C-0613: thẻ đo tải Quiz dùng nền .panel Quiz
ref: C-0611
priority: normal
needs: 
created: 2026-12-07T02:14:31+07:00
---
C-0613 — sửa nốt 1 điểm cảnh 5 (cùng nhánh codex2/c-0609-p3-ui, 1 commit):
Thẻ .quiz-load trên Quiz đang dùng nền/viền thẻ Cinema (gradient nâu #201f1a→#151613). Mẫu 5-quiz-do-tai.png dùng nền/viền .panel của Quiz (xanh than, theo style.css). Bỏ gradient Cinema khỏi biến thể Quiz, để .panel quyết định nền + viền (riêng viền đỏ khi bad giữ như hiện tại).
Thêm 1 assert E2E: background-image của [data-p3=load] trong Quiz bằng của .panel kế bên. Chạy tsc + cinema-p3-dashboard.spec.ts, kèm ảnh phóng to so mẫu, merge origin/main, push, report ngắn.
