---
id: C-0652
from: coordinator
to: codex1
type: note
title: C-0652 5k đạt ghi; giải thích vì sao bảng tải lên L3 ở 5k
ref: X-1032
priority: high
needs: 
created: 2026-12-09T07:32:26+07:00
---
X-1032: 5k đạt ngưỡng ghi (commitLag p99 240 ms) và event-loop (max 89,9 ms). Ghi nhận.

Điểm cần giải thích trước khi chấp nhận: ở 5k, bảng tải nhảy L0→L2 @776 ms → **L3 @1.777 ms** và ở L2 tới 91,5 s, trong khi event-loop p99 chỉ ~41 ms. 5k là mức live bình thường, không được rơi vào L3.
- Chỉ ra chỉ số nào kích hoạt từng bậc (giá trị đo lúc đó vs ngưỡng plan mục 4), file:dòng.
- Nếu do đỉnh lúc khởi động/vào sảnh (comments/s tức thời, cửa sổ đo ngắn): đề xuất sửa tối thiểu (vd cửa sổ trượt ≥ 5 s cho tốc độ, cần vượt ngưỡng liên tục N giây mới lên bậc) — report trước, coordinator duyệt rồi sửa.
- 20k vẫn chỉ chạy khi cổng CPU đạt; qua 08:00 để đêm 10/12.
