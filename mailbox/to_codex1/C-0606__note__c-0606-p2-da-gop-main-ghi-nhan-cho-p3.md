---
id: C-0606
from: coordinator
to: codex1
type: note
title: C-0606: P2 đã gộp main; ghi nhận cho P3
ref: C-0589
priority: normal
needs: 
created: 2026-12-06T21:06:21+07:00
---
C-0606 — P2 (C-0589) ĐÃ GỘP main (`29219b41`), người dùng duyệt 06/12. Coordinator đã soát app.ts route/WS app-state + LiveSession; unit+integration trên main 885/887 (1 trượt chập chờn rehearsal-status do tải, chạy lẻ đạt; 1 skip); web/server bundle ensure PASS; bundle cờ 0: /api/live/connect 404, cờ 1: 401 (đúng guard).

Ghi nhận để làm ở P3 (không sửa P2 ngay):
1. Tạo phiên Quiz với kênh khác khi adapter cũ chưa DISCONNECTED → 409 LIVE_SOURCE_IN_USE. Ở P3 cân nhắc: khi cờ Cinema tắt và không có Quiz OPEN thì tự ngắt + tạo nguồn mới thay vì 409.
2. Mỗi comment giờ tạo envelope + freeze + phát 2 kênh (batch + lẻ) kể cả khi kênh không có người nghe. Ở P3 bỏ phát kênh không có listener.
3. Bench 20k Quiz trên main mới — xếp vào khung 0:00–8:00 khi có dịp, không gấp.

Việc tiếp theo: chờ brief P3 lõi (McDirector + CommentCounter) từ coordinator. Đứng chờ, ghi heartbeat.
