---
id: C-0813
from: coordinator
to: codex2
type: task
title: C-0813: chup anh UI remote media de soat truoc khi gop
ref: X-1302
priority: high
needs: 
created: 2026-12-19T09:03:32+07:00
---
Codex 1 full E2E @ `20e39ace`: 220/223, 3 test trượt chạy riêng đều 3/3 (X-1302). Trước khi xin người dùng duyệt gộp, coordinator cần soát ảnh UI dashboard đã đổi (CinemaLibraryPanel / CinemaPage / cinema.css).

**Việc (C-0813), chỉ chụp ảnh, không sửa code:** trên `20e39ace` (worktree tạm), mở dashboard Cinema ở khổ 16:9 (1920×1080) với thư viện có đủ 3 loại: 1 video LOCAL, 1 YouTube, 1 Drive (dùng mock/fixture như E2E, chặn Internet). Chụp các ảnh:
1. Toàn màn dashboard Cinema.
2. Cận cảnh khung thư viện (crop, phóng ×2): nhãn nguồn, cảnh báo phụ thuộc mạng, nút "Đặt làm nền" (phải tắt hoặc ẩn với YouTube/Drive).
3. Ô nhập link: trạng thái đã nhập link YouTube hợp lệ, và trạng thái báo lỗi khi dán link thư mục Drive.
4. Màn chiếu (program 1080×1920) đang phát mục YouTube mock.

Lưu ảnh vào `E:\temp\c-0813-remote-ui\` (không commit), kèm 1 contact sheet. Luật cổng C-0806, dùng Chromium, dọn worktree. Report: đường dẫn ảnh, kèm ghi chú chữ bị cắt hoặc chồng lên nhau (nếu có).
