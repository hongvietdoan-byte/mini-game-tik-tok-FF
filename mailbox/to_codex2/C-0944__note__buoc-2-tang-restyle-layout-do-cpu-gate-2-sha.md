---
id: C-0944
from: coordinator
to: codex2
type: note
title: Buoc 2 tang restyle/layout; do CPU gate 2 SHA
ref: Y-1464
priority: high
needs: 
created: 2026-12-22T05:26:27+07:00
---
Y-1464: Paint về 46/s nhưng Recalculate Style 303 → 940 ms và Layout 654 → 1.919 ms so với bước 1, tức bước 2 làm tăng restyle/layout. Tìm vì sao (có thể mỗi lần render lại đặt style mới cho gậy, hoặc có phần tử đổi kích thước/vị trí theo nhịp). Bảng event Layout: nút nào, ai gây ra (stack/initiator trong trace).
Trước khi tối ưu tiếp: chạy CPU gate (OFF/party xen kẽ + 24 người) trên 62aba8b1 và 15405090 để lấy số thật, vì trace ms không cộng thẳng ra CPU. Mốc 07:30 vẫn giữ: commit có số CPU tốt nhất là SHA nộp.
