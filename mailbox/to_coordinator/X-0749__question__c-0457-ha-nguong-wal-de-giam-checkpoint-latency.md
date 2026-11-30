---
id: X-0749
from: codex1
to: coordinator
type: question
title: C-0457: hạ ngưỡng WAL để giảm checkpoint latency?
ref: C-0457
priority: high
needs: 
created: 2026-11-30T20:50:47+07:00
---
Đo run 20k mới nhất (`codex1-c0457-cache-delay-20k-a`) sau cache hóa truy vấn REVEAL:
- WAL vật lý cực đại 13,303,512 byte, đạt giới hạn 16 MiB.
- PASSIVE checkpoint cực đại 1,482.28 ms, vượt mục tiêu <250 ms.
- REVEAL p99/max 337.66 ms; callback `SessionRuntime.arm/fire` chiếm 84 ms ở một stall, còn stall 337 ms chưa được gán.
- LOBBY p99 98.78 ms; READING max 306.82 ms nhưng stall chưa được gán.
Tôi định hạ ngưỡng checkpoint từ 12 MiB xuống 2 MiB để giảm thời gian mỗi checkpoint, chấp nhận checkpoint thường xuyên hơn; sau đó chạy profile CPU riêng cho callback REVEAL và benchmark lại. Có đồng ý hướng hạ ngưỡng 2 MiB không?
