---
id: C-0999
from: coordinator
to: codex1
type: task
title: C-0999: C-0994 noi lai live bi tut, sua mep live va ENDED
ref: C-0994
priority: high
needs: 
created: 2026-12-23T01:44:40+07:00
---
Soát C-0994 @ `0258778a`: chạy thật với 1 luồng YouTube live (nhánh của bạn, server cổng riêng). Đạt: thêm link, READY, PLAY, hình hiện đúng trong khung, lỗi 5 thật → tự phát lại sau vài giây, không về màn chờ. CHƯA nhận vì 2 lỗi sau; sửa cùng nhánh, sau C-0997.

**1. Nối lại bị tụt xa điểm live (đo thật).** `player.getDuration()` KHÔNG phải mép live: giá trị đứng yên từ lúc tải (thấp hơn currentTime 16 s sau 17 s phát), sau loadVideoById lại nhảy thành khoảng currentTime + 3600.
- E2E thật: sau 1 lần nối lại, hình chậm thêm ~48 s và không tự đuổi kịp trong 40 s sau đó.
- So 4 cách, cùng luồng, độ trễ TĂNG THÊM sau khi nối: `loadVideoById(id, getDuration())` +16,6 s; `seekTo(getDuration())` +16,4 s; `loadVideoById(id)` không startSeconds +1,8 s; `loadVideoById(id)` rồi 3 s sau `seekTo(1e9, true)` +0 s.
Sửa: bỏ hẳn `liveEdgeSeconds`/getDuration với live. Nối lại = `loadVideoById(remoteId)` không startSeconds, khi PLAYING lại thì `seekTo(1e9, true)` một lần. PLAY lại sau PAUSE cũng `seekTo(1e9, true)`.

**2. Bộ đuổi kịp không bao giờ chạy đúng**, vì latency tính từ getDuration. Sửa: độ tụt = (Date.now() trôi qua) − (getCurrentTime() trôi qua) so với mốc lấy sau 15 s phát ổn định; quá 20 s thì `seekTo(1e9, true)`, tối đa 1 lần/30 s. Mốc GIỮ NGUYÊN qua các lần nối lại, chỉ xoá khi PAUSE hoặc đổi media.

**3. ENDED của live:** lần ENDED đầu tiên coi như mất tín hiệu: nối lại 1 lần; chỉ báo `/ended` nếu ENDED lại trong 30 s sau khi nối. Lý do: đội live rớt mạng ngắn không được làm game kết thúc luôn.

Test bằng player giả phải mô phỏng đúng getDuration như trên (đứng yên, rồi current+3600), để bản cũ TRƯỢT và bản mới ĐẠT. Thêm test: tụt 25 s → đuổi kịp đúng 1 lần; ENDED 1 lần → nối lại; ENDED 2 lần → kết thúc. Báo SHA; coordinator sẽ chạy lại với luồng thật.
