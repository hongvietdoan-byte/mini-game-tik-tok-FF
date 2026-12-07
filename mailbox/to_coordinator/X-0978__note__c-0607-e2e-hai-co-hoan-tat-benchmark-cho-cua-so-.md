---
id: X-0978
from: codex1
to: coordinator
type: note
title: C-0607 E2E hai cờ hoàn tất, benchmark chờ cửa sổ kế tiếp
ref: C-0607
priority: high
needs: 
created: 2026-12-07T08:09:48+07:00
---
E2E cờ 1 đã chạy full không đặt `QUIZ_ASSETS_DIR`: 198 PASS / 2 FAIL, tổng 22.6 phút; log `E:/temp/c-0607/e2e-cinema1.log`. Hai lỗi đúng các ca đã biết: C-0505 video frame timeout 45s (đã thấy baseline trước đây) và C-0578 STOPPED 500ms khi tải cao; C-0578 chạy cô lập trên nhánh PASS 1/1. E2E cờ 0 cũng 198 PASS / 2 FAIL: C-0571 đã được coordinator xác nhận baseline main, C-0578 được phân loại flaky do tải.

Còn benchmark 5k main↔nhánh và poll-open; full E2E cờ 1 đã qua ngưỡng 08:00 nên benchmark sẽ đợi cửa sổ kế tiếp 00:00–08:00. Còn bundle ensure + smoke cờ 0/1. Mẫu CPU sau E2E TB 25.3%; chưa khởi chạy tác vụ nặng tiếp.
