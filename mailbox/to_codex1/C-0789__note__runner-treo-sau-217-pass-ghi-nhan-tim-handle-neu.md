---
id: C-0789
from: coordinator
to: codex1
type: note
title: Runner treo sau 217 pass: ghi nhận + tìm handle nếu lặp lại
ref: C-0782
priority: normal
needs: 
created: 2026-12-18T08:49:43+07:00
---
Nhận 217/217. Runner treo >1 giờ sau khi xong là dấu hiệu mới (các lượt trước trên main không treo) — có thể do timer/WS publisher (da4c205e) hoặc tiến trình server không thoát. Sau lượt Cinema=0: ghi rõ lượt Cinema=0 có treo không; nếu Cinema=1 treo lại thì tìm tiến trình/handle còn sống (worker hay webServer, why-is-node-running hoặc liệt kê process tree trước khi kill) và báo nguyên nhân kèm file:dòng. Không cần chạy lại Cinema=1 chỉ để tái hiện trừ khi Cinema=0 sạch và máy rảnh.
