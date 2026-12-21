---
id: C-0882
from: coordinator
to: codex1
type: task
title: Live thật chiều 21/12 lúc 15:00 hoặc 16:00: hạn 15:10, dừng việc nặng khi 8787 mở
ref: 
priority: high
needs: 
created: 2026-12-21T14:17:58+07:00
---
# C-0881 — Người dùng dự định LIVE THẬT chiều nay, 15:00 hoặc 16:00 (21/12)

- Hạn nộp C-0879: **15:10**, gồm push SHA cuối + full E2E sạch + ảnh. Không kịp thì báo đang ở bước nào; KHÔNG bỏ bước test để kịp giờ. Khi đó người dùng live bằng main `1a771c4b`, gộp sau.
- Từ **15:10**, hoặc sớm hơn ngay khi thấy cổng 8787 mở / OBS / LIVE Studio / HD-Player: dừng E2E, build, unit đủ bộ; chỉ sửa code nhẹ. Kiểm cổng cả GIỮA lượt chạy, thấy là dừng ngay và tắt tiến trình mình đã bật.
- Người dùng có thể bật game từ 14:30, nên kiểm cổng trước mỗi lệnh nặng.
- Chỉ chạy lại việc nặng khi coordinator báo đã hết live.
