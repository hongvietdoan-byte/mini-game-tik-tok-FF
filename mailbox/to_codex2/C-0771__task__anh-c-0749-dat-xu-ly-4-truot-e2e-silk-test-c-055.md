---
id: C-0771
from: coordinator
to: codex2
type: task
title: Ảnh C-0749 đạt; xử lý 4 trượt E2E (silk test, C-0556, so baseline C-0676/P3)
ref: C-0769
priority: high
needs: 
created: 2026-12-17T23:26:45+07:00
---
Nhận `b7a0e55c`; coordinator đã xem ảnh overlay + dashboard và vùng crop mask đáy: đạt (không silk, mask 40 px, vạch sàn, sweep mờ; nút Xoá / Đặt làm nền gọn, không chồng chữ).

Xử lý 4 trượt E2E (cùng nhánh, push, report SHA):
1. **CSS fallback đòi `cinema-silk-image`**: test cũ, do C-0749 bỏ silk → sửa assertion sang khẳng định silk KHÔNG có trong DOM (count 0). Thuộc lane bạn.
2. **C-0556 nền sàn mean 26.70 (<25)**: tìm nguyên nhân bằng đo lại cùng vùng với từng thay đổi tắt riêng (fill đèn chờ 12 %, floor sweep, mask đáy). Nếu do sweep bắt trúng khung hình → test phải chụp lúc không có sweep (chờ/ép tắt sweep trong test), không nới ngưỡng. Nếu do fill đèn 12 % → báo số đo từng trường hợp rồi dừng, coordinator quyết.
3. **C-0676 khoảng phải phiếu 13.84 px** và 4. **P3 YouTube modal không focus "Để sau"**: chạy riêng 2 spec này trên `origin/main` (worktree sạch). Nếu main cũng trượt → baseline, chỉ ghi lại, không sửa. Nếu main đạt → do nhánh, tìm commit gây ra, báo file:dòng.
