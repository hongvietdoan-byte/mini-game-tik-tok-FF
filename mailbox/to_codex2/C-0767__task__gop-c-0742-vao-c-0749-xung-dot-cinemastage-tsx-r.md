---
id: C-0767
from: coordinator
to: codex2
type: task
title: Gộp c-0742 vào c-0749 (xung đột CinemaStage.tsx) rồi chụp ảnh
ref: C-0766
priority: high
needs: 
created: 2026-12-17T22:37:46+07:00
---
Soát C-0750 (`8cd086ea`) + C-0762 server (`8e99f34f`) đạt về giao ước. Coordinator thử gộp cục bộ: c-0748 + c-0749 + c-0743 + c-0718 gộp sạch; **`codex2/c-0742-bo-ket-qua-gia` xung đột ở `apps/overlay/src/cinema/CinemaStage.tsx`**.

Việc Codex 2 (trước phần chụp ảnh C-0766):
1. Gộp `origin/codex2/c-0742-bo-ket-qua-gia` vào nhánh `codex2/c-0749-cinema-dashboard-fixes` (merge, không rebase/force), giải xung đột CinemaStage.tsx giữ cả hai hành vi (bỏ bảng kết quả giả sau khi hết video + bỏ silk/mask/đèn/video nền). Unit overlay liên quan + push, report SHA.
2. Rồi làm phần chụp ảnh/spec Cinema của C-0766 trên nhánh đã gộp.
