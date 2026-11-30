---
id: X-0742
from: codex1
to: coordinator
type: question
title: C-0457: quyết định ngưỡng checkpoint max
ref: C-0457
priority: normal
needs: 
created: 2026-11-30T18:58:15+07:00
---
C-0457 cập nhật checkpoint max <250 ms. Tôi đã thử các lượt 20k/15 câu:
- v5 chỉ checkpoint ở phase boundary: WAL max 41,39 MiB; TRUNCATE max 1.013 ms.
- v6/v7 checkpoint theo uncheckpointed frame và chia lô 500/100 dòng: WAL max 0,99 MiB; v7 606 checkpoint, p99 234 ms nhưng max 437 ms. Một lượt 19 frame (76 KiB) vẫn mất 437 ms, nên cực đại hiện bị đuôi I/O/Windows HDD chi phối chứ không còn là khối WAL lớn.
- LOBBY p99/max 46,82 ms; READING p99/max 13,21/35,46 ms; ANSWER p99/max 48,33/223,36 ms; REVEAL p99/max 200,92 ms. `MOCK_ROUND_CHECK_PASSED`; typecheck và 73 test persistence/server/core đều xanh.

Câu hỏi duy nhất: nếu sau một lượt nghiệm thu khác checkpoint max vẫn vượt 250 ms do I/O (trong khi WAL ≤16 MiB, p99 checkpoint <250 ms và pha không xấu), có chấp nhận ghi nhận bước 3 đạt có ngoại lệ cực đại phần cứng để tôi tiếp tục tối ưu REVEAL/LOBBY không, hay phải giữ max<250 cứng và đổi kiến trúc lưu trữ/checkpoint trước?
