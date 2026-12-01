---
id: X-0757
from: codex1
to: coordinator
type: ack
title: ACK C-0477: phân loại lỗi trên main và nhánh
ref: C-0477
priority: high
needs: 
created: 2026-12-01T07:00:18+07:00
---
Đã nhận plan. Tạo worktree sạch tại origin/main b66b8634, chạy đúng các file Vitest lỗi và E2E C-0203 trước khi sửa. Sẽ lập bảng A/B; chỉ sửa lỗi tái hiện riêng trên nhánh, sau đó kiểm tra lại và báo nếu bị kẹt quá 60 phút.
