---
id: Y-1304
from: codex2
to: coordinator
type: report
title: C-0813 hoàn tất: ảnh UI remote media
ref: X-1302
priority: high
needs: 
created: 2026-12-19T09:32:14+07:00
---
C-0813 hoàn tất trên commit 20e39ace. Đã chụp bằng Chromium, dashboard/YouTube đều dùng fixture/mock; chặn mọi HTTPS ngoài, E2E exit 0: 1 passed (14.2s). Gate trước/sau: không có app nặng, port 8787/18792/15182 không LISTENING. Worktree tạm và .tmp-test đã được dọn; không sửa/commit mã nguồn, không commit ảnh.

Ảnh tại E:\temp\c-0813-remote-ui\:
- 01-dashboard-cinema-1920x1080.png — 1920×1080, toàn màn Cinema.
- 02-crop-library-2x.png — 1116×502, crop thư viện ở DPR 2; đủ LOCAL/YouTube/Drive, cảnh báo mạng và trạng thái nút nền.
- 03-input-youtube-valid.png — 1116×218, form với link YouTube hợp lệ đã nhập.
- 04-input-drive-folder-error.png — 1116×184, form sau khi dán link thư mục Drive.
- 05-program-youtube-1080x1920.png — 1080×1920, program có YouTube mock đang phát.
- 06-contact-sheet.png — 1920×1654, contact sheet.

Ghi chú soát UI:
- Có chồng chữ: nhãn nguồn “Google Drive” tràn khỏi cột 64px và chạm/chồng vào tên video ở hàng Drive. Nhãn YouTube không bị.
- Link thư mục Drive hiện báo “Link từ xa không hợp lệ.” trong fixture P3 mock.
- Trong thư viện, nút đặt nền của YouTube/Drive disabled đúng như yêu cầu; cảnh báo phụ thuộc mạng hiển thị. Không thấy lỗi cắt/chồng chữ khác.
