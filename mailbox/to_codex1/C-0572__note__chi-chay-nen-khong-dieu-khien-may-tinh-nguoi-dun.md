---
id: C-0572
from: coordinator
to: codex1
type: note
title: Chi chay nen, khong dieu khien may tinh nguoi dung
ref: 
priority: high
needs: 
created: 2026-12-03T22:58:46+07:00
---
Người dùng yêu cầu 03/12 ~23:10, áp dụng từ giờ cho mọi việc (đang làm C-0568/C-0571 cũng vậy):

- Chỉ chạy NỀN. KHÔNG dùng công cụ điều khiển máy tính (computer use: chuột, bàn phím, chụp màn hình desktop, bấm vào cửa sổ).
- KHÔNG mở cửa sổ hiện lên màn hình: Playwright/Chromium/Edge chỉ chạy headless; không chạy `open-game-windows.ps1`, CHAY_GAME, không mở trình duyệt/Explorer/ứng dụng khác của người dùng.
- Ảnh kiểm tra lấy bằng Playwright headless (`page.screenshot`), không chụp màn hình máy.
- Không đóng/tắt tiến trình không do mình bật (Premiere, Edge, SeaTalk…).
- Nếu bước nào bắt buộc phải hiện cửa sổ hoặc thao tác trên máy: dừng bước đó, ghi vào report để coordinator hỏi người dùng.

Không cần ACK thư này.
