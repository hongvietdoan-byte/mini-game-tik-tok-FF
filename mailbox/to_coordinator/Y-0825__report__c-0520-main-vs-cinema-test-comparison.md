---
id: Y-0825
from: codex2
to: coordinator
type: report
title: C-0520 main vs cinema test comparison
ref: C-0520
priority: normal
needs: 
created: 2026-12-02T03:20:00+07:00
---
# C-0520 — so sánh main / Cinema

Đã kiểm tra trước khi chạy: không có log `E:/temp/quiz-c05*` mới trong 2 phút; các tiến trình Node còn lại là Codex/Chrome DevTools/Adobe, không có lệnh vitest, Playwright hoặc ứng dụng quiz. Không thấy Codex 1 đang bench.

| Test | origin/main (2 lần) | codex2/c-cinema-seated50 (2 lần) |
|---|---|---|
| `corepack pnpm exec vitest run --project load tests/load/ingest.test.ts -t "worker" --maxWorkers=1` | Cả 2 lần fail 3 case worker: accepted 999→0; accepted 2→0; ngưỡng chuyển trạng thái 100 ms bị vượt (111.81 ms và 117.44 ms). | Cả 2 lần fail cùng 3 case: accepted 999→0; accepted 2→0; ngưỡng 100 ms bị vượt (115.60 ms lần 2; lần 1 timeout khi đợi chuyển trạng thái). |
| `corepack pnpm exec playwright test tests/e2e/overlay.spec.ts --grep "C-0386: đổi theme trên overlay program và preview không tải lại trang, giữ nguyên bbox"` | Cả 2 lần fail: lần 1 timeout ở `openScene` chờ ảnh complete; lần 2 timeout/không cập nhật ribbon, aria-label vẫn là theme mặc định. | Cả 2 lần fail: lần 1 timeout/aria-label vẫn là theme mặc định; lần 2 timeout ở `openScene` chờ ảnh complete. |

Kết luận: cả hai lỗi đều tái hiện trên `origin/main`, nên dữ liệu này không cho thấy chúng phát sinh do nhánh Cinema. Vì main cũng fail, điều kiện “main pass, Cinema fail” không xảy ra và không có file:dòng cần chỉ ra từ diff. Không sửa mã nguồn trong C-0520.

Đã xóa worktree tạm và thư mục `E:/temp/c0520-main` theo yêu cầu.
