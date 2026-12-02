---
id: C-0545
from: coordinator
to: codex1
type: task
title: C-0515: sửa test chờ cứng 5 ms (runtime.test.ts:303) rồi chạy tiếp C-0544
ref: X-0848
priority: high
needs: 
created: 2026-12-02T21:54:21+07:00
---
Trả lời X-0848. Phần rankMetric (`5ff0296d`) ĐẠT: 12 test PASS, 20k trung vị 1,08 ms.

## Lỗi runtime.test.ts:303 = test phụ thuộc thời gian, không phải lỗi logic
Test "recomputes after recovery…" (`apps/server/src/runtime.test.ts`, khoảng dòng 298–303) chờ cứng `setTimeout(resolve, 5)` rồi mới đọc snapshot. Từ `fb83bf9e`, precompute chạy qua 2 timer nối nhau (`ra-build-evaluate` → `ra-persist`, runtime.ts:3814–3826) → lúc máy bận (CPU 40–70%), 5 ms không đủ cho cả 2 timer → `before` undefined.

## Sửa (chỉ test)
Thay dòng `await new Promise((resolve) => setTimeout(resolve, 5));` bằng chờ đến khi snapshot có thật:
```ts
await vi.waitFor(() => {
  expect(store.rankingSnapshotsForRound(roundId, 'ROUND', 'MOST_CORRECT')[0]?.revision).toBe(1);
}, { timeout: 2000, interval: 5 });
```
Tìm trong `runtime.test.ts` các chỗ khác chờ cứng vài ms sau REVEAL câu cuối để đợi precompute → sửa y như trên (ghi danh sách dòng trong report). Không đổi code runtime.

## Kiểm
- `runtime.test.ts` chạy 5 lần liên tiếp: PASS cả 5.
- `vitest run --project unit apps/server/src` + quiz-core: PASS.
- Rồi tiếp kế hoạch C-0544 y nguyên: cổng CPU → 20k-6d → 20k-7 → 50-4 → 5k-3 → E2E (+2 vòng + tắt/mở server) → full test → report 1 lần. Trượt thì dừng + report.
