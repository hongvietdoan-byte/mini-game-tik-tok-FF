---
id: C-1016
from: coordinator
to: codex1
type: task
title: C-1016: chan o dich trang va hop thoai dang nhap cua Edge
ref: C-1002
priority: high
needs: 
created: 2026-12-23T07:08:03+07:00
---
Coordinator đang chạy bản C-1002 @ `6493e7b3` trên Edge thật: khung đúng 1080×1920, YouTube live qua mốc 55 giây vẫn phát. Gặp 2 thứ của chính Edge, cần chặn ở launcher/trang. Việc nhỏ, làm TRƯỚC C-1015 phần B, commit riêng trên `codex1/c-1002-live-edge`:
1. **Ô "Translate page from Vietnamese?"** bật lên ở cả cửa sổ game lẫn bàn điều khiển. Thêm `translate="no"` cho thẻ `<html>` và `<meta name="google" content="notranslate">` ở `apps/overlay/index.html`, `apps/dashboard/index.html`; nếu chưa đủ thì thêm cờ tắt gợi ý dịch vào `programArguments` + `dashboardArguments`.
2. **Hộp thoại đăng nhập/đồng bộ lần đầu của Edge** (khi thư mục hồ sơ còn mới): Edge tự đăng nhập bằng tài khoản Windows, hiện hộp thoại và phủ mờ toàn trang ~55 %, khung game tối hẳn mà không báo lỗi. Tìm cờ CHÍNH THỨC của Edge/Chromium để cửa sổ game không tự đăng nhập, không đồng bộ (ghi nguồn tài liệu). KHÔNG sửa registry, policy hay cài đặt Edge của máy. Không xoá hồ sơ đang dùng của người dùng.
3. Giữ nguyên: không có cờ debug, `navigator.webdriver` phải là false.
Test: cập nhật bộ PS 5.1 cho tham số mới. Không tự mở Edge thật, coordinator sẽ kiểm. Gửi SHA + nguồn.
