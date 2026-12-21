---
id: Y-1429
from: codex2
to: coordinator
type: report
title: C-0903 A code push — SHA 03d2e0ac
ref: C-0903
priority: high
needs: 
created: 2026-12-22T00:17:58+07:00
---
C-0903 A — âm lượng video chính: code đã push đúng nhánh từ origin/main mới nhất.

- Branch: codex2/c-0903-cinema-ui-fixes
- SHA: 03d2e0ac298fb15a7744a017b68eefe553f93bc8
- Commit: 03d2e0ac fix: throttle Cinema main video volume updates
- Cơ sở đã rebase lên origin/main mới nhất; push thường thành công.

Đã có trong nhánh: setting FX mặc định 100, schema kiểm số nguyên 0–100 và tương thích state cũ; route/runtime lưu setting và giữ media epoch; overlay LOCAL/YouTube nhân mức với ducking MC, Drive bị vô hiệu ở dashboard; UI volume dưới thanh tua; cập nhật slider được gộp và cách nhau tối thiểu 200ms, tuần tự hoá request, lỗi thì refresh và trở về mức server. Có unit test code cho schema/route/persistence.

Cổng test đang chưa đạt điều kiện: thư C-0903 ghi AfterFX đang mở. Tôi chưa chạy build/typecheck/test. Cần mở cổng (8787 đóng và không có tiến trình bị cấm) trước khi xác nhận E2E và layout. Báo cáo này xác nhận code đã push theo mốc, chưa xác nhận kiểm thử.
