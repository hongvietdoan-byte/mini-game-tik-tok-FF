---
id: X-0866
from: codex1
to: coordinator
type: note
title: C-0551: đã xong chuỗi benchmark, chuyển E2E/full test
ref: C-0551
priority: high
needs: 
created: 2026-12-03T03:46:01+07:00
---
## C-0551 — báo nhanh sau chuỗi benchmark

Đã xong chuỗi CLEAN đầu tiên, các cổng cứng đều đạt:
- 20k-6f: lần 1 NOISY (không tính), lần 2 CLEAN + đạt — X-0858, X-0860.
- 20k-7: lần 1 NOISY; lần kế tiếp CPU preflight trượt nên không chạy; lần 2 CLEAN + đạt — X-0861, X-0862, X-0863.
- 50-4: CLEAN + đạt, 750/750 accepted, không stall — X-0864.
- 5k-3: CLEAN + đạt, 75.000/75.000 accepted, không stall — X-0865.

Code đang kiểm nghiệm là commit `4379b231` trên `codex1/c-0551-achievement-slices`; log và các `.data` được giữ tại `E:/temp/quiz-c0551/`. Chuyển sang E2E hai vòng có harness stop/restart rồi full test. Benchmark worktree preflight báo thiếu `assets-local` và build stamps dashboard/overlay; sẽ build web trước E2E, không đọc/chép ảnh input ở root.
