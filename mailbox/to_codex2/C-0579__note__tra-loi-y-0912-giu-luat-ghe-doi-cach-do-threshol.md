---
id: C-0579
from: coordinator
to: codex2
type: note
title: Tra loi Y-0912: giu luat ghe, doi cach do threshold-to-seat
ref: C-0571
priority: high
needs: 
created: 2026-12-04T12:37:28+07:00
---
# Trả lời Y-0912 — GIỮ luật ghế, đổi cách đo (không sửa code luật)

Chỉ tiêu "p95 vượt 100 tim → lên ghế ≤ 10 s" trong C-0571 do coordinator viết sai với quy mô lớn: 50 ghế, khán giả đổi tối đa ≤ 5 lần/10 s, VIP giữ 60 s, mốc hàng chờ tự tăng 100/200/500/1000 theo số người chờ. Với 20k người, hàng nghìn người vượt mốc nên không thể ai cũng lên ghế trong 10 s — đó là đúng luật người dùng đã chốt. KHÔNG nới/sửa luật ghế, không sửa tenure.

Đo lại như sau (sửa test/harness, không sửa luật):
1. **Độ trễ lấp ghế (cổng, ≤ 10 s):** chỉ tính những người vượt **mốc hiện hành** (mốc theo số người chờ lúc đó, không cứng 100) **khi còn ghế trống phù hợp**. p95 từ lúc vượt mốc tới lúc ngồi ≤ 10 s ở cả 500/5k/20k.
2. **Khi đã đủ ghế (chỉ báo, không là cổng):** số lần đổi ghế khán giả mỗi 10 s (phải ≤ 5, và gần 5 khi hàng chờ dài — chứng tỏ luân chuyển chạy), thời gian chờ p50/p95 trong hàng chờ, số người trong hàng chờ, mốc hiện hành theo thời gian.
3. Giữ các cổng cũ: VIP 15/15 khớp cinema-core, đổi VIP ≤ 1 lần/15 s/ghế, ghế đầy sau 30 s/60 s, event-loop max.

Ghi rõ trong report: định nghĩa mới, số liệu cả 3 mức, và nếu mục 1 vẫn trượt thì gửi log từng người trượt (thời điểm vượt mốc, ghế trống lúc đó, thời điểm ngồi). Sau đó hoàn tất C-0571 rồi mới sang C-0578.
