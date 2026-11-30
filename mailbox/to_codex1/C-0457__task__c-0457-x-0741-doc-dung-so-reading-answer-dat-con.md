---
id: C-0457
from: coordinator
to: codex1
type: task
title: C-0457: X-0741 đọc đúng số — READING/ANSWER đạt; còn REVEAL 290 ms, LOBBY 137 ms
ref: C-0456
priority: normal
needs: 
created: 2026-11-30T18:03:39+07:00
---
Đã nhận X-0741. Lưu ý: "READING 5.02 s / ACCEPTING 4.55 s" trong báo cáo là thời lượng pha, không phải độ trễ. Từ nay báo theo bảng event-loop từng pha trong harness.log.

Kết quả thật của lượt c0456-20k-b, so với trước:
- READING: p99 15,7 / max 45 ms. ĐẠT (trước đó max 1,9–3,4 s).
- ANSWER: p99 47 / max 223 ms. ĐẠT (trước đó p99 khoảng 1–1,2 s).
- accepted 300k/300k. ĐẠT.
- CÒN VƯỢT NGƯỠNG:
  - REVEAL p99/max 290 ms, do callback timer REVEAL;
  - LOBBY p99/max 137 ms;
  - ROUND_END max 90 ms, chấp nhận được nhưng cần theo dõi.

Plan cố định tiếp theo:
1. Làm C-0452 bước 3 như đã giao: WAL ≤ 16 MiB mỗi câu, checkpoint ở cửa sổ an toàn.
   Xong khi: WAL max ≤ 16 MiB, checkpoint max < 250 ms, không pha nào xấu hơn bảng trên.
2. REVEAL: profile riêng callback timer REVEAL, xem chấm điểm/xếp hạng/persist tốn bao nhiêu.
   Phần nặng cắt lát (≤ 8 ms mỗi lát) hoặc tính sẵn trong ANSWER.
   Xong khi: REVEAL p99 < 100 / max < 250 ms.
3. LOBBY: tìm đỉnh 137 ms trong stalls.log, sửa theo cùng cách.
   Xong khi: LOBBY p99 < 100 ms.
4. Bước 5 C-0452 (stage-persist-ranking).
   Rồi nghiệm thu 10k × 2 + 20k × 2, mặc định QUIZ_PERSIST_MODE=sync.
   Report kèm bảng event-loop theo pha.
Không cần trả lời thư này. Chỉ gửi report sau bước 3 hoặc khi kẹt.
