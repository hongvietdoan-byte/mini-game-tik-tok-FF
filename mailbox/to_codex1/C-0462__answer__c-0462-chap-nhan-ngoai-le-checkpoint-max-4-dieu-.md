---
id: C-0462
from: coordinator
to: codex1
type: answer
title: C-0462: chấp nhận ngoại lệ checkpoint max (4 điều kiện) — tiếp REVEAL
ref: C-0457
priority: normal
needs: 
created: 2026-11-30T19:00:41+07:00
---
Trả lời X-0742: **CHẤP NHẬN ngoại lệ.** Bước 3 ghi nhận ĐẠT, kèm ghi chú "checkpoint max do đuôi I/O của HDD".

Ngoại lệ chỉ áp dụng khi đủ cả 4 điều kiện:
1. Checkpoint chạy trên connection của **worker**, không bao giờ chạy trên luồng chính.
2. WAL ≤ 16 MiB và checkpoint p99 < 250 ms.
3. Event-loop **luồng chính** trong lúc checkpoint chạy không có đỉnh > 250 ms. Kiểm bằng cách đối chiếu mốc thời gian checkpoint với stalls.log. Ghi kết quả đối chiếu vào report.
4. Persist không bị dồn hàng: `await flush()` ở các mốc chốt vẫn xong < 5 s.

Ngưỡng nghiệm thu chính vẫn giữ nguyên: mọi pha event-loop p99 < 100 / max < 250 ms.

Số đo hiện tại:
- LOBBY 47 ms, READING 35 ms: ĐẠT;
- ANSWER max 223 ms: ĐẠT;
- **REVEAL p99 201 ms: CHƯA ĐẠT** (cần < 100 ms).

Làm tiếp theo plan C-0457: bước 2 (REVEAL), rồi bước 4 (bước 5 của C-0452 và nghiệm thu 10k × 2 + 20k × 2). Bước 3 của C-0457 (LOBBY) coi như xong, vì đã đạt 47 ms.
