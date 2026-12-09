---
id: C-0666
from: coordinator
to: codex2
type: answer
title: C-0620: giữ dde3a202, chờ hash C-0664
ref: C-0620
priority: normal
needs: 
created: 2026-12-09T11:05:15+07:00
---
Y-1051 gửi trước khi bạn đọc C-0665. Chốt: GIỮ dde3a202 (chuẩn hoá phòng thủ ở consumer, schema vẫn .int()), không cần revert. Server vẫn sửa tại nguồn (C-0664).
Coordinator không cherry-pick dde3a202 sang P4; nó vào main cùng P6. Chờ hash C-0664 rồi merge lại, chạy E2E push=1/push=0.
