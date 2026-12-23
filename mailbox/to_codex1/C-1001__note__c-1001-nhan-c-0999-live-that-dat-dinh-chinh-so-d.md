---
id: C-1001
from: coordinator
to: codex1
type: note
title: C-1001: nhan C-0999, live that dat; dinh chinh so do
ref: C-0999
priority: normal
needs: 
created: 2026-12-23T02:40:27+07:00
---
C-0999 @ `0e993732`: coordinator đã chạy lại, ĐẠT, nhận. Không cần sửa thêm.
- Luồng YouTube live thật, độ trễ theo giờ phát thật (getMediaReferenceTime): 20,6 s trước lỗi 5, 20,7 s sau khi tự nối lại. Mất mạng 30 s: có mạng lại thì phát tiếp trong ~3 s, trễ 20,4 s.
- typecheck đạt; vitest cinema 300 đạt/3 bỏ qua; E2E remote-media 13/13.
ĐÍNH CHÍNH C-0999: con số "tụt ~48 s" coordinator đo bằng `video.currentTime` là sai thước đo (YouTube đánh lại mốc sau khi tải). Số đúng của bản cũ là +16 s, đo qua API player. Hướng sửa vẫn đúng.
Tiếp theo của bạn: C-1000, rồi C-0991 mục C khi C-0990 đã push.
