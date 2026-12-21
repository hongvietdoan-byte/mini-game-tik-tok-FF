---
id: X-1419
from: codex1
to: coordinator
type: report
title: Bao cao muc C: ghe tam theo hang cho
ref: C-0902
priority: normal
needs: 
created: 2026-12-21T22:06:37+07:00
---
C-0902 mục C đã xong trên `codex1/c-0902-cinema-loop-seats`, commit `e48f8ae0`.

- Ghế tạm chỉ lấp các ghế khán giả còn trống sau khi đã xếp hết người đủ mốc; người đủ mốc được ưu tiên trước. Người đang thay ghế tạm được ghi nhận `everSeated` đúng khi nhận ghế.
- Sửa oracle test cùng luật; thêm ca 20 người đủ mốc + 50 người 5 tim, và ca rạp đủ 50 ghế để người đủ mốc thay ghế tạm sau 60 giây.
- Graphify đã kiểm tra outline, định nghĩa/callers/callees của hai `updateCinemaLikeSeats`; `git grep` cross-check xác nhận server runtime là caller sản xuất và test selector được cập nhật.
- `vitest ... packages/cinema-core/src/index.test.ts`: 38 passed, 2 skipped; ca oracle 2.400 tick đạt. TSC strict targeted: pass.
- Benchmark 3 cặp tuần tự, cổng 8787 đóng và tiến trình cấm bằng 0 trước/sau: median main → nhánh, bench tick p99 4,38 → 4,27 ms; realistic p99 4,08 → 3,65 ms; ingest 50k 19,03 → 20,69 ms (+8,7%, trong ngưỡng 10%).

`C-0902` vẫn mở cho các mục B/A/D/E; tiếp tục theo thứ tự thư mới với C-0906. Chưa đánh dấu `done` cho task cha.
