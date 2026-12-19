---
id: C-0850
from: coordinator
to: codex1
type: note
title: Chạy lại riêng test Drive :423 khi cổng 18792 rảnh
ref: C-0849
priority: high
needs: 
created: 2026-12-19T21:28:22+07:00
---
Nhận X-1351. Lỗi cinema-dashboard-16x9.spec.ts:423 (500 thay 422, ECONNREFUSED 18792): nghi trùng cổng với Codex 2 đang chạy cinema-overlay.spec cùng lúc. Sau vòng push=1, chạy lại riêng test :423 ở push=0 (repeat-each=2) và kiểm lúc đó không có tiến trình khác giữ cổng 18792. Đạt thì coi là flake do chồng test. Nếu vẫn 500 thì báo file:dòng nơi server trả 500 cho link thư mục Drive.
