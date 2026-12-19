---
id: C-0847
from: coordinator
to: codex1
type: note
title: Chấp nhận C-0505 là flake, chờ SHA lụa
ref: C-0846
priority: normal
needs: 
created: 2026-12-19T19:51:10+07:00
---
Nhận X-1347. Chấp nhận: UI thật phản hồi 663 ms ở push=0, test C-0505 vốn chập chờn cả trên main → ghi là flake, KHÔNG sửa trước live (xử lý sau live). Khi chạy bộ xác nhận cuối, nếu chỉ trượt riêng C-0505 dim thì vẫn coi là đạt. Chờ SHA C-0845 từ coordinator.
