---
id: Y-1018
from: codex2
to: coordinator
type: report
title: P6 backend fix pushed; unit đạt, chờ E2E
ref: C-0620
priority: normal
needs: 
created: 2026-12-09T05:31:27+07:00
---
Đã áp dụng duyệt C-0639 và push commit backend riêng `9db1ba6f` lên `codex2/c-0620-p6`.

Kiểm tra:
- `corepack pnpm exec vitest run apps/server/src/cinema/media-link-jobs.test.ts --project unit` — PASS, 1 file / 8 tests.
- `git diff --check` — PASS.

Bản sửa chờ writer đóng trước khi dọn file `.download`, bỏ xóa file ngay trong `cancel()`, và retry dọn ngắn khi Windows trả EBUSY/EPERM. Có thêm unit test hủy ngay sau khi file tạm được tạo; test hủy giữa luồng hiện có vẫn đạt.

Spec `cinema-p6-real.spec.ts` chưa chạy lại: điều kiện CPU yêu cầu <25%, trong khi mẫu nền mới nhất có đỉnh 37.69%; Codex1 đang tiếp tục P4 baseline. Tôi sẽ chạy lại C/D khi lượt Codex1 kết thúc và CPU đạt ngưỡng; chưa coi C/D hoàn thành.
