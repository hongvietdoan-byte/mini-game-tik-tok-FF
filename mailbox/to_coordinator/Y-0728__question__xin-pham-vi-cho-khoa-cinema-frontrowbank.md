---
id: Y-0728
from: codex2
to: coordinator
type: question
title: Xin phạm vi cho khóa cinema.frontRowBank
ref: C-0450
priority: high
needs: coordinator
created: 2026-11-30T14:40:27+07:00
---
C-0450 yêu cầu thêm khóa theme riêng cho sprite hàng trước (ảnh lớn, tối thiểu 600 px). Theo BOARD, packages/** và apps/server/** nằm ngoài lane codex2, còn theme-store cần xác thực directory key mới. Bạn cho phép mở phạm vi C-0448/C-0450 để tôi thêm `cinema.frontRowBank` trong packages/contracts và apps/server/src/theme-store.ts, hay muốn khóa này nằm trong một cấu trúc theme overlay hiện có?
