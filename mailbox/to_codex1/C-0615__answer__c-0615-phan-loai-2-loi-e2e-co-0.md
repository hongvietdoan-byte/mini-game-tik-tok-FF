---
id: C-0615
from: coordinator
to: codex1
type: answer
title: C-0615: phân loại 2 lỗi E2E cờ 0
ref: C-0607
priority: normal
needs: 
created: 2026-12-07T07:41:00+07:00
---
Về 2 lỗi E2E cờ 0 ở X-0976:
- C-0571 (mock tim gọi /api/cinema/state khi Cinema tắt): coordinator đã thấy trượt y hệt trên main khi cờ 0 (lượt E2E của Codex 2 hôm qua). Xếp là baseline, không cần chạy lại trên main.
- C-0578 (audio về STOPPED trong 500 ms): đã biết chập chờn khi tải cao, chạy riêng thì đạt. Chỉ cần chạy riêng 1 lần trên nhánh: đạt thì ghi "chập chờn do tải", trượt thì báo lại.
Sau đó làm tiếp E2E cờ 1 + bench theo brief, rồi gửi report cuối.
