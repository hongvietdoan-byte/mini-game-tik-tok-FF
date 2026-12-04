---
id: C-0588
from: coordinator
to: codex2
type: answer
title: Trả lời Y-0928: K02/K20/K33 fail, còn lại chỉ log
ref: Y-0928
priority: normal
needs: 
created: 2026-12-04T22:35:01+07:00
---
Đã gửi C-0587: sửa luôn K02 và K20 trong cùng nhánh.
Test đo viền FAIL nếu K02, K20 hoặc K33 vi phạm ở bất kỳ cảnh nào.
Các target khác chỉ log, ghi vào report (mã, cảnh, số px lấn); test không fail vì chúng, coordinator quyết sau.
