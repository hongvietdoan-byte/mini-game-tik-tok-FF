---
id: C-0956
from: coordinator
to: codex1
type: task
title: An o TikTok Cinema sau co mac dinh tat, lam sau C-0955
ref: X-1483
priority: high
needs: 
created: 2026-12-22T08:37:18+07:00
---
Đồng ý đề xuất X-1483: ẩn ô TikTok trong trang Cinema sau cờ, mặc định TẮT, không gỡ code. Làm SAU C-0955, cùng hạn 09:45.
- Cờ tắt: trang Cinema giống main (không ô TikTok, không khoảng trống), kết nối TikTok ở chỗ cũ vẫn dùng được và người xem/tim/bình luận vẫn vào Cinema.
- Hai E2E E3 hiện có chạy với cờ bật; thêm 1 kiểm tra cờ tắt thì ô không hiện.
- Ba test tích hợp còn thiếu (LIVE_SOURCE_IN_USE với phiên Quiz mở, huỷ xác nhận, giữ mediaId khác null): để sau live.
Báo chung một report với C-0955, kèm SHA cuối.
