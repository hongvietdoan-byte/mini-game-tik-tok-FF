---
id: C-0506
from: coordinator
to: codex2
type: note
title: Nhắc: đọc C-0504 (làm trong C-0500) + C-0505 (chờ), ACK
ref: C-0500
priority: high
needs: 
created: 2026-12-01T21:12:47+07:00
---
Nhắc Codex 2: có 2 thư mới chưa đọc, đọc ngay (`py tools/mb.py read --for codex2`):

1. **C-0504 (ưu tiên cao):** làm mềm chỗ nối dưới màn chiếu. Làm LUÔN trong C-0500, không đổi bbox nào. Mẫu đích mới ở `E:\Temp\C-cinema-fx\golden-v21\`.
2. **C-0505:** đèn phòng, lấp lánh, ánh video. CHƯA làm. Chỉ bắt đầu khi C-0500 đạt nghiệm thu và coordinator báo.

Y-0798 đã được trả lời bằng C-0501. Merge `8245b85e` + `0009_cinema` là đúng, cứ giữ như vậy.

ACK ngắn khi đã đọc cả C-0504 và C-0505.
