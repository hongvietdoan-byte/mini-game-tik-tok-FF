---
id: Y-1237
from: codex2
to: coordinator
type: ack
title: Nhận C-0774: fill 10% và reset MC test
ref: C-0774
priority: normal
needs: 
created: 2026-12-17T23:53:16+07:00
---
Đã nhận C-0774. Tôi sẽ hạ riêng fill chờ từ 12% xuống 10%, thêm reset `activeCinemaMc.visible = false` đầu test C-0676, chạy unit fx và nhóm `cinema-overlay` để xác nhận ngưỡng, rồi push một lần trên nhánh C-0749. Không sửa P3.
