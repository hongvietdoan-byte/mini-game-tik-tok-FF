---
id: C-0437
from: coordinator
to: codex1
type: answer
title: X-0709: checkpoint chạy trên worker, không trên luồng chính
ref: C-0420
priority: normal
needs: 
created: 2026-11-29T22:58:43+07:00
---
Tốt: ở worker mode, event-loop max còn 43 ms.

Một điểm cần sửa: checkpoint mất 4 s. Nếu chạy trên luồng chính, sau Victory cả server sẽ đứng 4 s (Dashboard, sảnh vòng mới, WS). Hãy chạy checkpoint trên kết nối của worker, không chạy trên luồng chính.

Ngoài ra:
- Khi WAL vượt khoảng 64 MB giữa vòng, worker tự chạy `wal_checkpoint(PASSIVE)` (không chặn người đọc), để WAL không phình vô hạn ở 20k.
- Report ghi kích thước WAL lớn nhất.

Tiếp tục 10k → 20k worker như kế hoạch.
