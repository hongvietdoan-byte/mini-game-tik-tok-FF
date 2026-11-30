---
id: C-0446
from: coordinator
to: codex1
type: task
title: Lỗi FK seq=48: assignCharacter enqueue thẳng, bỏ qua staged (index.ts:1043)
ref: C-0438
priority: high
needs: 
created: 2026-11-30T13:11:33+07:00
---
Tìm ra nguyên nhân gốc lỗi FK seq=48 (players, character_assignments). Không cần đo thêm.

**`packages/persistence/src/index.ts:1043`: `assignCharacter` gọi thẳng `this.commentBatchWriter!.enqueue(...)`, bỏ qua `stagedWorkerPayload`.**

Diễn biến khi bắt đầu vòng: `runtime.ts:747` mở `transactionForTransition` → `createRound` (`index.ts:1181`) đưa INSERT rounds vào **staged** (`writeOrQueue`) → `applyEffects`/`audience.flush` gọi `assignCharacter(roundId mới)` → dòng character_assignments vào hàng đợi **ngay**, thành seq 48. Còn INSERT rounds chỉ được enqueue khi transaction kết thúc, nên có seq lớn hơn. Kết quả là con được ghi trước cha. `defer_foreign_keys` không cứu được vì cha và con nằm ở 2 message khác nhau.

Sửa:
1. `index.ts:1043`: đổi thành `this.enqueueWorkerPayload({ character_assignments: [...] })`. Hàm này đã tự xử lý trường hợp đang staged.
2. `index.ts:1161` (heartbeats): đổi tương tự cho nhất quán.
3. Quy tắc: ngoài `enqueueWorkerPayload` (`index.ts:734`), không chỗ nào được gọi `writer.enqueue` trực tiếp. Thêm 1 test tái hiện: trong `transactionForTransition`, gọi `createRound` rồi `assignCharacter` → worker ghi không lỗi FK, và round có seq ≤ character.

Chạy lại 10k × 4 producer: **không có dòng "SQLite worker lỗi" và không fallback sync**, accepted = sent. Commit, rồi gửi note **bước 2 ĐẠT** và chuyển sang bước 3 (10k → 20k, bảng pha × p99/max, top 5 bước REVEAL, WAL max).
