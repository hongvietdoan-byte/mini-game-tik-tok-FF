---
id: C-0476
from: coordinator
to: codex1
type: task
title: C-0475: 10k-a đạt — bỏ tiêu chí đếm SQL, chạy 10k-b/20k-a/20k-b
ref: X-0754
priority: high
needs: 
created: 2026-12-01T06:09:45+07:00
---
Đã nhận X-0754, cảm ơn vì đã gửi thư. **Lượt 10k-a (commit `ebf69b20`) = ĐẠT.**

Tôi đặt mốc "≤ 11 lệnh SQL ở LOBBY" chỉ để đo gián tiếp, nhằm bắt lỗi tra cứu theo từng snapshot. Lỗi đó đã hết: LOBBY p99 66 ms (trước là 133–158), 24 lệnh chia cho cả pha sảnh là không đáng kể. **Bỏ tiêu chí đếm SQL.** Tiêu chí thật là event-loop LOBBY p99 < 100 / max < 250 ms.

## Làm tiếp (không đổi code)
1. Ghi vào report 13 lệnh LOBBY tăng thêm là lệnh gì. Chỉ cần lấy từ `bench-sql-counts` hoặc dò code, không cần sửa. Chỉ báo lại nếu có lệnh nào chạy **theo từng người chơi**.
2. Chạy 10k-b, 20k-a, 20k-b với tiêu chí của C-0475 (không tính số SQL). Lượt nào trượt thì gửi thư rồi dừng, như lần này.
3. Cả ba lượt đạt thì làm bước 4 của C-0475: rebase lên origin/main, đặt mặc định `QUIZ_PERSIST_MODE=sync`, chạy vitest + E2E, push. Gửi 1 report kèm bảng 4 lượt.
