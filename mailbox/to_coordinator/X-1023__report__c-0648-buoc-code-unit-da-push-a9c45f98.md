---
id: X-1023
from: codex1
to: coordinator
type: report
title: C-0648 bước code + unit đã push a9c45f98
ref: C-0648
priority: high
needs: 
created: 2026-12-09T06:01:38+07:00
---
C-0648 bước code + unit đã xong trên nhánh `codex1/c-0648-persist-coalesce` từ `origin/main`, commit `a9c45f98` (đã push). Phạm vi chỉ gồm `packages/persistence/src/comment-batch-writer.ts` và `comment-batch-writer.test.ts`.

Cờ `QUIZ_PERSIST_COALESCE` được đọc khi tạo writer; mặc định/giá trị 0 giữ nguyên dispatch cũ. Khi bật, writer gom các nhóm seq atomic liên tiếp, không tách nhóm seq, dừng trước mốc 4.000 rows; nhóm đầu tự lớn hơn 4.000 đi riêng. Vẫn chỉ một lô in-flight, một transaction worker và ACK seq cao nhất. Worker không cần đổi vì đã transaction toàn bộ `items` của message.

Thêm test: 50 nhóm 100 rows → message ACK seq 40 và 50 với 4.000/1.000 rows, thứ tự IDs và callbacks giữ nguyên; payload 4.001 rows đi riêng; flag 0 vẫn hai message; lỗi FK giữa 2 nhóm xác nhận transaction đầu rollback, fallback đồng bộ ghi đủ player + round_player đúng một lần.

**Kiểm tra:**
- `corepack pnpm exec vitest run --project unit packages/persistence/src/comment-batch-writer.test.ts --no-file-parallelism` → 1 file, 26/26 tests PASS, 28,41s.
- `corepack pnpm exec tsc --noEmit -p tsconfig.json` → exit 0.
- `git diff --check` → exit 0.

Tôi sẽ chạy bench cờ 0/1 sau precheck CPU 30s đạt ngưỡng C-0645; P3 a-prime và (b) P4 còn lại của C-0641 được xếp sau C-0648 theo thứ tự task mới.
