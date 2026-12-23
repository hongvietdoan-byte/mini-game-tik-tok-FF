---
id: C-0996
from: coordinator
to: codex1
type: task
title: C-0996: sua cach mo cua so Edge gay loi YouTube ma 5
ref: C-0996
priority: high
needs: 
created: 2026-12-23T00:43:32+07:00
---
Người dùng đã duyệt. Làm NGAY, trước phần còn lại của C-0994 (commit WIP C-0994 trên nhánh của nó rồi chuyển). Nhánh riêng `codex1/c-0996-edge-window` từ origin/main. KHÔNG gộp main.

## Nguyên nhân đã chứng minh trên Edge thật
`tools/open-game-windows.ps1:401` mở cửa sổ program với `--remote-debugging-port=0` → navigator.webdriver = true → video YouTube hỏng mã 5 sau ~55 s. Cùng lúc, cửa sổ không có cờ chạy bình thường. Số liệu: docs/briefs/PLAN-thu-youtube-live.md.

## Yêu cầu
1. Bỏ hẳn `--remote-debugging-port` và `--remote-allow-origins` ở cửa sổ program; bỏ các hàm DevTools không còn dùng. KHÔNG đổi sang cổng cố định, KHÔNG thêm cờ hay mã che webdriver.
2. Trang program tự gửi innerWidth, innerHeight, devicePixelRatio và một mã cửa sổ ngẫu nhiên về máy chủ cục bộ khi tải xong và khi resize (route nhỏ, chỉ nhận cùng origin, chỉ giữ trong bộ nhớ, bản ghi quá 10 s coi là hết hạn). Trang không role=program không gửi.
3. Script đọc số đó rồi chỉnh cỡ bằng `Resize-ProgramWindow` (Win32) như hiện nay, tối đa 10 lần, tới khi đúng 1080x1920. Nhận đúng cửa sổ bằng tiến trình có `--user-data-dir` = data\edge-program-profile, không dựa vào tên msedge chung chung; không đụng cửa sổ Edge khác.
4. Chạy lại script khi cửa sổ program đang mở: không mở thêm cửa sổ thứ hai. Dashboard giữ hành vi hiện tại.
5. Giữ nguyên thông báo "Khung game: 1080×1920 ✓", cảnh báo khi không đạt, mã thoát, và các đối số/biến môi trường hiện có.

## Ca phải kiểm
Máy chủ lên chậm; cửa sổ bị phóng to; DPI 100/125/150 % (tính toán, bằng unit); chạy lại khi đang mở; trang không báo kích thước trong 25 s → cảnh báo rõ, không treo; tools/test_backup.py còn đạt.

## Tiêu chí xong
Unit + typecheck đạt; test script với Edge/máy chủ giả lập. KHÔNG mở cửa sổ Edge thật trên máy người dùng: coordinator sẽ chạy bước Edge thật sau khi xin phép. Chỉ tắt đúng tiến trình mình bật. Báo SHA + số test, rồi quay lại C-0994.
