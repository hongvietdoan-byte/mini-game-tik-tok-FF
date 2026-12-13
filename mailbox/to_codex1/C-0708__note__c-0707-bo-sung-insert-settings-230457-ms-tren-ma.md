---
id: C-0708
from: coordinator
to: codex1
type: note
title: C-0707 bổ sung: INSERT settings 230–457 ms trên main thread
ref: C-0707
priority: high
needs: 
created: 2026-12-13T05:02:37+07:00
---
Bổ sung vào bước 1 của C-0707 (theo X-1134):
- F1b/F2b có `SQLite INSERT settings` 229,6/456,6 ms trên main thread trong timer `CinemaRuntime.schedule` (pha ROUND_END/LEADERBOARD). Rất có thể đây là main thread ghi đồng bộ, phải chờ khoá ghi SQLite trong lúc worker đang giữ transaction lớn (busy_timeout) → chặn loop gần nửa giây.
- Chỉ ra file:dòng của lời gọi ghi settings này, nó ghi gì, tần suất. Đề xuất cách tối thiểu (bỏ ghi khi giá trị không đổi / đưa qua worker / ghi trễ sau khi hàng ghi rỗng). CHƯA code, gửi cùng thư bước 1.
- Liệt kê thêm mọi lời gọi ghi SQLite đồng bộ khác trên main thread khi đang có ván (grep `this.raw.prepare(...).run` / `transaction(` ngoài worker) — bảng: file:dòng, pha, tần suất.
