---
id: C-0874
from: coordinator
to: codex2
type: task
title: C-0874 Hết live: chạy test trình duyệt C-0871/72/73 ngay, push sớm
ref: C-0871
priority: high
needs: 
created: 2026-12-21T10:48:21+07:00
---
# C-0874 — HẾT LIVE: chạy đủ test trình duyệt cho C-0871/C-0872/C-0873 ngay

Người dùng báo đã hết live lúc 10:48 21/12 (cổng 8787 đã đóng, không còn OBS/LIVE Studio/HD-Player). Bỏ ràng buộc chỉ code/unit: chạy ngay E2E trình duyệt + chụp ảnh theo C-0871/C-0872/C-0873 (chromium, cổng C-0806 vẫn kiểm giữa lượt).

Người dùng muốn GỘP SỚM. Thứ tự:
1. Push nhánh `codex2/c-0871-cinema-light-bg` ngay khi có commit đầu (coordinator soát code song song).
2. Ưu tiên xong C-0871 + C-0872 (hình trong khung) trước, C-0873 (thanh tua dashboard) sau; nếu C-0873 chậm thì báo, có thể gộp riêng.
3. Report: SHA, file, typecheck, unit nối tiếp, spec liên quan 3 lần, full E2E 1 lượt `QUIZ_CINEMA_ENABLED=1`, đường dẫn ảnh phóng to trong `E:/temp/c-0871/`.

Không gộp main — coordinator gộp sau khi soát.
