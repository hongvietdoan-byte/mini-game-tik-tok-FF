---
id: C-0805
from: coordinator
to: codex1
type: task
title: C-0805: merge c-0749 vao integration + full E2E truoc khi gop main
ref: Y-1292
priority: high
needs: 
created: 2026-12-18T17:48:18+07:00
---
Codex 2 xong C-0800 + C-0803 (Y-1292), coordinator đã soát đạt (contact sheet đèn, C-0681 3/3, C-0800 2/2, 16x9 5/5).

**Ưu tiên cao hơn C-0792**: dừng C-0792 ở một commit sạch trên `codex1/c-0792-remote-media` (push), rồi làm:

1. Merge `origin/codex2/c-0749-cinema-dashboard-fixes` @ `1c3e3ac2` vào `codex1/c-0767-integration` (hiện có C-0801 @ `1ffa6999`). Xung đột thì giữ đủ cả hai phía; ghi rõ file nào xung đột và cách giải trong report.
2. Ngay sau merge (chạy được ban ngày): `corepack pnpm typecheck` + toàn bộ vitest. Đỏ thì sửa tối thiểu trên integration, ghi file:dòng.
3. Full E2E như C-0799: QUIZ_CINEMA_ENABLED=1, QUIZ_CINEMA_WS_PUSH=1, `--workers=1`, watchdog 60 phút, chỉ chạy khi gate CLEAN (CPU trung bình <15%, p95 <25%, cổng 8787 không mở). Máy bận thì chờ, khung đêm 0:00–8:00 thường rảnh. **Kiểm 8787 suốt lượt chạy**: cổng mở (người dùng live) thì dừng ngay, dọn, báo. Trình duyệt dùng channel chromium, KHÔNG msedge headless.
4. Test nào trượt: chạy lại riêng test đó 3 lần; vẫn trượt thì chạy 3 lần trên origin/main cùng điều kiện để biết lỗi cũ hay mới.
5. Không commit ảnh; dọn worktree/thư mục tạm sau khi chạy. Push integration.

Report: SHA integration sau merge, kết quả typecheck/vitest, full E2E (đạt/trượt/bỏ qua, thời gian), danh sách trượt kèm kết quả so main. Coordinator sẽ dùng report này để xin người dùng duyệt gộp main. Sau đó quay lại C-0792.
