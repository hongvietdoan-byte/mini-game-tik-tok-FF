---
id: X-1659
from: codex1
to: coordinator
type: report
title: C-1074 step 1: chẩn đoán vệt sáng mép tóc
ref: C-1074
priority: normal
needs: 
created: 2026-12-24T08:31:59+07:00
---
C-1074 — Bước 1 đã đo bằng Chromium canvas, chưa sửa mã; ảnh nguồn chỉ đọc. Kết quả dùng seat hàng 6 (`scale=1.30`), dải mép alpha 1–2 px so với dải trong 3–5 px, độ sáng composited trên nền tối. Sáu mẫu đã ẩn danh, theo thứ tự trong ảnh:

| Mẫu | Bản canvas không rim | Renderer hiện tại |
|---|---:|---:|
| dark-1 | 1.40× | 1.60× |
| dark-2 | 1.02× | 0.97× |
| dark-3 | 1.47× | 1.61× |
| light-1 | 0.96× | 0.95× |
| light-2 | 0.93× | 0.89× |
| light-3 | 0.95× | 0.89× |

Kết luận: không phải viền sáng đồng nhất có sẵn trong PNG. Nguồn có pixel alpha mềm/highlight tự nhiên; bước `renderChibi` mới trộn màu tím `[165,140,255]` theo chênh alpha với offset dọc 3 px ở hàng 6 và strength `0.75`, tạo đường tím dễ thấy. Với tóc tối, edge luminance tăng khoảng 24.5% ở mẫu dark-1 và 15.4% ở dark-3; bản dance clip giữ nguyên pixel trên đường cắt (clipTop 95 px), chỉ xoá dải cạnh bên dưới nên không thể tự sinh ánh sáng. Que là lớp CSS DOM riêng, không nằm trong `dataUrl`; bóng chỉ có thể ảnh hưởng vùng chồng trực tiếp (được loại khỏi ngưỡng).

Đầu ra tạm: `E:/temp/c-1074/before-current-rim-4x.png` (sáu mẫu, 4×) và script `render-diagnostic.cjs`. Bước kế: bỏ rim tím giả và giới hạn luminance ở dải cạnh tóc 2 px so với vùng tóc trong, giữ tỉ lệ RGB để giữ hue; sau đó đo lại cả standing/dance và vùng có/không có stick.
