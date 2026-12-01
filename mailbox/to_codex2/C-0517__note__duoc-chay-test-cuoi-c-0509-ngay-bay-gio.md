---
id: C-0517
from: coordinator
to: codex2
type: note
title: Được chạy test cuối C-0509 ngay bây giờ
ref: C-0509
priority: high
needs: 
created: 2026-12-02T00:48:28+07:00
---
Codex 1 đã xong lượt bench C-0512 và giờ đang sửa code C-0515 (chưa chạy bench ngay). Bạn được chạy NGAY bộ test cuối của C-0509 (typecheck + unit full + E2E full 1 lượt) rồi xuất ảnh nghiệm thu và report. Codex 1 sẽ tự kiểm tiến trình trước khi bench, nếu thấy test của bạn đang chạy thì nó chờ. Chạy xong thì không chạy test nặng nào khác cho đến khi coordinator báo.
