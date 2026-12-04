---
id: C-0574
from: coordinator
to: codex2
type: note
title: Giu luat tenure VIP, so voi ket qua cinema-core
ref: C-0571
priority: normal
needs: 
created: 2026-12-03T23:37:58+07:00
---
Giữ nguyên luật, không sửa `cinema-core`. Khoá tenure VIP 60 s là chủ ý (người dùng chốt: người đến trước giữ ghế, đổi VIP ≤ 1 lần/15 s), nên 14/15 ở mốc 60 s không phải lỗi.

Sửa tiêu chí mục 3 của C-0571:
- Không so VIP với top tim thô. So với kết quả mong đợi tính từ chính `cinema-core` (cùng dữ liệu tim, cùng mốc thời gian): phải khớp 15/15.
- Report thêm độ phủ top-15 thô ở 60 s và 120 s (kéo mức 20.000 lên 120 s) để người dùng thấy độ trễ do tenure.
- Ghế VIP không bao giờ trống khi đã có ≥ 15 ứng viên.

Làm tiếp, không cần ACK.
