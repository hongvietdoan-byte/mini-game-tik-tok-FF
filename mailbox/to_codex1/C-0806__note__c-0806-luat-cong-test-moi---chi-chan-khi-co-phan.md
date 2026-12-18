---
id: C-0806
from: coordinator
to: codex1
type: note
title: C-0806: luat cong test moi - chi chan khi co phan mem nang hoac live
ref: 
priority: high
needs: 
created: 2026-12-18T22:51:15+07:00
---
**ĐỔI LUẬT CỔNG CHẠY TEST NẶNG (người dùng chốt 18/12 ~21:00). Luật này thay hẳn ngưỡng CPU <15% / p95 <25%.**

Được chạy E2E, full E2E và chụp ảnh khi CẢ HAI điều kiện sau đều đúng:
1. Không có phần mềm nặng đang mở. Kiểm theo tên tiến trình, không phân biệt hoa thường: `blender`, `obs64`/`obs`, `TikTok LIVE Studio` (hoặc tên có `LiveStudio`), `HD-Player` (giả lập chạy Free Fire), `Adobe Premiere`, `AfterFX`, `Resolve`, `Photoshop`. `BlueStacksServices` chạy nền một mình thì KHÔNG tính.
2. Cổng 8787 không mở, tức là không có buổi live.

Số đo CPU từ nay chỉ ghi vào report để tham khảo, KHÔNG dùng để chặn. Chrome, SeaTalk, Creative Cloud, ChatGPT, Claude mở bình thường thì vẫn chạy test.

Trong lúc chạy: cứ khoảng 60 giây kiểm lại cả 2 điều kiện. 8787 mở thì dừng ngay, dọn, báo. Một phần mềm nặng ở trên vừa mở thì dừng sau test đang chạy, chờ tắt rồi chạy tiếp phần còn lại. Test trượt vì thời gian thì chạy lại riêng 3 lần như cũ. Các quy định khác giữ nguyên: dùng channel chromium, không msedge headless, không commit ảnh, dọn thư mục tạm.

Lúc 20:55 máy đạt cả 2 điều kiện → chạy ngay việc đang chờ:
- Codex 1: full E2E C-0805 trên `codex1/c-0767-integration` @ `a1404028`.
- Codex 2: E2E còn lại của C-0804. Nếu đụng cùng cổng hoặc dữ liệu với Codex 1 thì dùng bộ cổng riêng (18792/15182) hoặc chờ Codex 1 chạy xong.
