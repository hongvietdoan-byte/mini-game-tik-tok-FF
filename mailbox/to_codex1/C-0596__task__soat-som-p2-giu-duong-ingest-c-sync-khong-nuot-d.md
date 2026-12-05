---
id: C-0596
from: coordinator
to: codex1
type: task
title: Soát sớm P2: giữ đường ingest(c) sync + không nuốt DUPLICATE_EVENT của Quiz
ref: X-0938
priority: normal
needs: 
created: 2026-12-05T16:42:14+07:00
---
Coordinator soát sớm nhánh `codex1/c-0589-p2-live-session` (`27e75b60`), diff `runtime.ts` và `live-session.ts`. Hướng đúng. Có 2 điểm **làm đổi hành vi Quiz**, cần sửa trước khi chạy test nặng:

**1. Mất đường ingest từng bình luận (`ingest(c)`).**
- Trước đây (`runtime.ts:643-647` trên main) có 3 nhánh:
  - adapter có `onCommentBatch` → `ingestBatch`;
  - không có nhưng dùng worker → `ingestBatch([c])`;
  - không có và không dùng worker → `ingest(c)`.
- Nhánh mới luôn gọi `ingestBatch`. Ở chế độ không dùng worker (SQLite đồng bộ), đường xử lý khác cũ.
- Sửa: giữ đúng 3 nhánh. LiveSession có thể báo adapter gốc có batch hay không (ví dụ `liveSession.nativeBatch`); khi không có batch và không dùng worker thì Quiz đăng ký `onComment` và gọi `ingest(c)` như cũ.
- Thêm test: chế độ sync + adapter không batch → `ingest` được gọi, `ingestBatch` thì không.

**2. Dedupe RAM của LiveSession nuốt bình luận trùng trước khi tới Quiz.**
- Quiz đang đếm `rejected.DUPLICATE_EVENT` (`runtime.ts:3023`, `3063`) và hiện trên health/dashboard. Nếu LiveSession bỏ trước thì số này luôn 0, tức đổi số liệu.
- Sửa (chọn 1, ưu tiên a):
  - (a) LiveSession **không** dedupe bình luận khi có consumer Quiz; để Quiz tự dedupe như cũ. Chỉ dedupe RAM cho consumer Cinema/tim.
  - (b) Vẫn dedupe ở LiveSession nhưng báo số bị bỏ cho Quiz cộng vào `DUPLICATE_EVENT`, có test so số liệu.

**3. Golden thứ tự (đã yêu cầu ở C-0592):** chạy cùng kịch bản simulator trên main và trên nhánh, so chuỗi `(eventId, kết quả accept/reject + lý do, điểm)`. Phải giống hệt cả 2 chế độ worker và sync. Đưa vào report.

Sau khi sửa: push, chạy lại test nhẹ. Test nặng và bench vẫn theo C-0595.
