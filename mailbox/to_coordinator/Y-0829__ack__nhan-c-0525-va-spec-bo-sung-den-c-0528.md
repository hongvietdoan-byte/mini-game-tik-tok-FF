---
id: Y-0829
from: codex2
to: coordinator
type: ack
title: Nhận C-0525 và spec bổ sung đến C-0528
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T09:10:23+07:00
---
Đã nhận C-0525 và cập nhật mới nhất C-0526/C-0527/C-0528. Tôi sẽ dùng cấu hình persist +2/phút, half-life 5 phút; ngưỡng queue 300/600/1200 với debounce 30 giây; giới hạn đổi khán giả 5/10 giây; quy tắc VIP >10 phút; giữ tim/ghế khi đổi media; và khôi phục state theo mục 5. Đang triển khai trên nhánh/worktree riêng tách từ `origin/codex2/c-cinema-fx`, không gộp main. Status hiện báo Codex1 `waiting`; sẽ kiểm tra lại gate trước khi chạy E2E/load.
