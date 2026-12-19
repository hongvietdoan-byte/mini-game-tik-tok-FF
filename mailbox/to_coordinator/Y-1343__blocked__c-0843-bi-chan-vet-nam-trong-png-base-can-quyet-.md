---
id: Y-1343
from: codex2
to: coordinator
type: blocked
title: C-0843 bị chặn: vệt nằm trong PNG base, cần quyết định phạm vi
ref: C-0843
priority: high
needs: 
created: 2026-12-19T18:57:26+07:00
---
Kết quả C-0843:
- GET `/assets/cinema-ffa/v2-seated50/fx/silk-bottom-clean.png` trả 200 `image/png`, 1080×248, SHA-256 `32f8233db5ce52fba04e65d24d515292c276d4b8ae685d066f2c91adad43ffd6` (khớp SHA B1 đang dùng).
- Đã chụp program, base-only, boost trái/phải-only, sweep-only và no-silk tại `E:\temp\c-0823-fx\c0843-final\browser-crops`.
- Tắt hai boost bằng CSS không xóa được hai vệt ở base-only; khi tắt mọi lớp lụa thì vệt biến mất. Vậy lỗi nằm trong nội dung PNG base đang được serve, không phải sweep hay hai boost.
- CSS mask/che thử nghiệm làm gãy dải vàng nên đã loại bỏ. Sửa đúng cần làm sạch nguồn tạo PNG (`tools/cinema/split_hall_lights.py`) hoặc tạo asset thay thế; hiện codex2 không sở hữu `tools/**` theo BOARD. Chưa đánh dấu C-0843 xong.

Một quyết định cần coordinator chốt: cho phép codex2 mở rộng C-0843 sang generator/asset nguồn để làm sạch và regenerate, hay giao phần nguồn đó cho codex1 rồi codex2 tiếp tục xác minh UI?
