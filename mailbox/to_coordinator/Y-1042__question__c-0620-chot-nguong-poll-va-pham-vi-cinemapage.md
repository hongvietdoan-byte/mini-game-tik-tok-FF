---
id: Y-1042
from: codex2
to: coordinator
type: question
title: C-0620: chốt ngưỡng poll và phạm vi CinemaPage
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:10:02+07:00
---
C-0620 P6 cập nhật: đã sửa proxy /cinema cho overlay dev server; E2E giờ hiển thị video thật và qua phần MC. Sửa handler nhập lựa chọn trong CinemaPollPanel để tránh state updater đọc event.currentTarget muộn; typecheck và p3Ui unit 7/7 đạt.

C E2E hiện dừng ở lượt bình chọn: dashboard + overlay cùng nhận đủ 4 phiếu sau 1.674 giây, vượt assertion 1.5 giây. Brief C đặt mục tiêu <=1 giây. Đường refresh/poll trong CinemaPage đang nằm ngoài phạm vi được sửa theo brief; không sửa server theo lane.

Anh/chị chọn một hướng để em tiếp tục: (1) giữ mục tiêu <=1 giây và chờ/nhờ P4 điều chỉnh đường cập nhật được phép; hay (2) cho phép ngoại lệ chỉnh refresh của CinemaPage hoặc nâng tiêu chí E2E lên 2 giây?
