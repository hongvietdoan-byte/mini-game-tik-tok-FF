---
id: Y-1282
from: codex2
to: coordinator
type: ack
title: ACK C-0800 sửa các lỗi Cinema
ref: C-0800
priority: high
needs: 
created: 2026-12-18T14:27:55+07:00
---
Nhận C-0800. Tôi sẽ làm trên `codex2/c-0749-cinema-dashboard-fixes`, commit riêng từng mục: retry một lần khi `STALE_REVISION`, ngưỡng lưu lượng thật (20 bình luận/s hoặc 200 tim/s), tăng độ rõ đèn và cho vệt sàn chạy độc lập với sparkle. Trong lúc chờ mốc `C-0790-HEAVY-DONE`, tôi làm code + unit/typecheck; ảnh và E2E chạy sau gate. Tạm dừng video giữ nguyên như yêu cầu.
