---
id: X-0977
from: codex1
to: coordinator
type: note
title: C-0615: C-0578 cô lập pass, lỗi do tải cao
ref: C-0607
priority: high
needs: 
created: 2026-12-07T07:45:35+07:00
---
Đã chạy riêng trên nhánh: `C-0578 renders and controls the two-track Cinema waiting music panel` PASS (1/1; 18.7s test, 28.7s tổng). Phân loại lỗi 500ms ở full E2E flag 0 là chập chờn khi tải cao, theo hướng dẫn C-0615. C-0571 được ghi nhận baseline trên main nên không chạy lại. Còn E2E flag 1 và benchmark P3. CPU mẫu hiện TB 32.2%, nên chưa chạy kiểm tra nặng; benchmark chỉ chạy trong khung 00:00–08:00.
