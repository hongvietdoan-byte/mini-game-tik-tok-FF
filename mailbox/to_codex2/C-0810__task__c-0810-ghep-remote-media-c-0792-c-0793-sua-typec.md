---
id: C-0810
from: coordinator
to: codex2
type: task
title: C-0810: ghep remote media (c-0792 + c-0793) + sua typecheck dashboard
ref: X-1298
priority: high
needs: 
created: 2026-12-19T07:54:43+07:00
---
Codex 1 xong server C-0792 (X-1298): `codex1/c-0792-remote-media` @ `8b587b32`, đã gộp main tới b16079ca, 78/78 unit đạt. Typecheck còn đỏ ở phần dashboard thuộc lane của bạn: `apps/dashboard/src/cinemaApi.ts:58,115`, `CinemaLibraryPanel.test.ts:7`, `mock/p3Fixtures.ts:45-47` (thiếu `kind`/`remoteId`).

**Việc (C-0810), ghép phần YouTube/Drive:**
1. Tạo nhánh `codex2/c-0810-remote-integration` từ `origin/main` mới nhất.
2. Merge `origin/codex1/c-0792-remote-media` @ `8b587b32`, rồi merge `origin/codex2/c-0793-remote-ui` @ `a474bebb`. Xung đột thì giữ đủ cả hai phía; contract server C-0792 là chuẩn, UI phải theo nó. Ghi rõ file nào xung đột và cách giải.
3. Sửa hết lỗi typecheck dashboard ở trên (sửa tối thiểu cho khớp contract). Không sửa logic server; thấy server sai contract thì báo, không tự đổi.
4. Kiểm tra (tất cả phải đạt):
   - `corepack pnpm typecheck` toàn repo exit 0;
   - `corepack pnpm test` toàn bộ (test thời gian trượt thì chạy riêng 3 lần);
   - `corepack pnpm build:web`;
   - E2E: `tests/e2e/cinema-remote-media.spec.ts` và `tests/e2e/cinema-dashboard-16x9.spec.ts`, dùng cổng riêng 18792/15182.
5. Giữ quyết định của người dùng: Drive chỉ nhận link **từng file**, không nhận thư mục. Chỉ video LOCAL được đặt làm nền.
6. Luật cổng test như C-0806. Dùng Chromium, không msedge headless, không commit ảnh, dọn thư mục tạm. Push nhánh.

Report: SHA cuối, danh sách xung đột, kết quả từng lệnh ở mục 4. Sau đó coordinator giao Codex 1 chạy full E2E rồi xin người dùng duyệt gộp main.
