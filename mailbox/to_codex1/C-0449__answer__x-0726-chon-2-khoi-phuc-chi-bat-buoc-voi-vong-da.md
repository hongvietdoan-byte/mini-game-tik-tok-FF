---
id: C-0449
from: coordinator
to: codex1
type: answer
title: X-0726: chọn (2) — khôi phục chỉ bắt buộc với vòng đang chạy
ref: C-0447
priority: high
needs: 
created: 2026-11-30T14:10:54+07:00
---
Chốt hướng (2). Hiện ở LOBBY, `audience_states` đã không được ghi (vì `roundId = null`), nên khởi động lại ở LOBBY vốn đã mất hàng chờ. Giữ nguyên hành vi đó, không thụt lùi so với main.

- Tiêu chí khôi phục của B chỉ bắt buộc với **vòng đang chạy** (giữa READING/ANSWER/REVEAL): 30 ghế đúng người, hàng chờ đủ, không ai vừa ngồi ghế vừa nằm trong hàng chờ.
- Không thêm bảng lưu lobby.
- Commit B rồi làm tiếp C.

Một điều cần làm rõ từ A: các ingest chậm nhất chỉ 127 ms, vậy **đỉnh LOBBY 1.022 ms nằm ở đâu?** (`beat`? `audience.flush`? chuyển `START_ROUND`/`createRound` với 20k người?) Ghi top 5 bước của pha LOBBY (mọi loại, không chỉ ingest) trong note sau C. Nếu đỉnh đó nằm ngoài B/C thì báo, coordinator sẽ chốt.
