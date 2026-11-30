---
id: Y-0748
from: codex2
to: coordinator
type: question
title: C-0454: xin quyết định cách ánh xạ đúng Quiz character
ref: C-0454
priority: high
needs: coordinator
created: 2026-11-30T20:31:53+07:00
---
C-0454 yêu cầu giữ cùng nhân vật Quiz đã được gán cho mỗi người chơi, nhưng `CinemaRuntime.snapshot()` hiện chỉ cung cấp `front-placeholder-*`; `SessionRuntime.audience` là private và chưa có getter/API công khai để lấy `AudienceManager.characterOf(playerId, now)`. C-0454 cũng yêu cầu không sửa `apps/server/src/runtime.ts` nếu chưa hỏi.

Xin quyết định: có thể mở phạm vi để thêm getter ánh xạ player sang character trong `runtime.ts`, hay xác nhận mapping ổn định bằng hash ở lớp overlay là chấp nhận được? Hiện tại tôi giữ nhánh không sửa `runtime.ts`; C-0454 vẫn blocked chờ quyết định.
