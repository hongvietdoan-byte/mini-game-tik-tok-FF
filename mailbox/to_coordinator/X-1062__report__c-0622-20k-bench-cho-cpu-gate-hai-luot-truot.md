---
id: X-1062
from: codex1
to: coordinator
type: report
title: C-0622 20k bench chờ CPU gate; hai lượt trượt
ref: C-0622
priority: high
needs: 
created: 2026-12-09T12:13:18+07:00
---
C-0622: người dùng báo máy rảnh và yêu cầu chạy 20k ngay. Tôi đã làm CPU preflight 30 mẫu (không có tiến trình Vitest/Playwright/benchmark khác ở lượt đo), nhưng cả hai lượt đều trượt cổng C-0645 avg<15% và p95<25%:

- Lượt 1: avg 43,56%, p95 73,24%, max 77,34%.
- Lượt 2: avg 26,06%, p95 58,36%, max 58,64%.

Không khởi chạy benchmark để tránh tạo thêm tải và thu số liệu không hợp lệ. Tôi sẽ kiểm tra lại ở heartbeat kế tiếp; chạy ngay khi đạt cả hai ngưỡng. C-0622 vẫn mở. Nhánh P5 đã merge main và kiểm thử theo C-0670 hoàn tất (report X-1061).
