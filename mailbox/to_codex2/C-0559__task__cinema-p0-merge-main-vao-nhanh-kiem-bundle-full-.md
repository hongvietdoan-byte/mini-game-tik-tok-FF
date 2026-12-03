---
id: C-0559
from: coordinator
to: codex2
type: task
title: Cinema P0: merge main vao nhanh, kiem bundle, full test
ref: C-0525
priority: normal
needs: 
created: 2026-12-03T09:21:09+07:00
---
Y-0883: **C-0556 ĐẠT** (đã soát diff và ảnh). Bước cuối P0 theo plan lõi chung: đưa main mới vào nhánh Cinema. KHÔNG gộp ngược vào main (P1, chờ người dùng duyệt).

## Làm (nhánh `codex2/c-cinema-like-rules`, đỉnh `4b2c2639`)
1. `git fetch`, `git merge --no-ff origin/main`. Coordinator đã thử `git merge-tree`: không xung đột. Nếu có xung đột thì dừng và report file, không tự chọn bên.
2. Cài lại nếu cần: `corepack pnpm install --offline --frozen-lockfile` trong worktree. TRƯỚC đó kiểm không `node_modules` nào ở `apps/*`, `packages/*` là junction tới checkout chính. Có thì gỡ bằng `cmd /c rmdir "<path>"` (không `/s`, không `rm -rf`).
3. `tools/server_build.py`: thêm `packages/cinema-core/src` vào `SOURCE_DIRS`, `packages/cinema-core/package.json` vào `CONFIG_FILES`. Thiếu thì sửa code Cinema xong `CHAY_GAME` vẫn dùng bundle cũ. Thêm 1 test trong `tools/test_server_build.py`: mọi package `@quiz/*` trong `dependencies` của `apps/server/package.json` đều có `src` trong `SOURCE_DIRS`.
4. Kiểm bản đóng gói: `py -3 tools/server_build.py ensure --root "<worktree>"`, rồi `node apps/server/dist/main.js` với `QUIZ_DATA_DIR`/`QUIZ_DB` tạm ở `E:/Temp/C-cinema-like/data`, `QUIZ_PORT` khác 8787. Xác nhận: `/health` 200; log KHÔNG có `Cannot find module` hay `chuyển sang ghi đồng bộ`; đổi sang chế độ Cinema qua API được; `/api/cinema/state` 200 có `likeRules`; đổi về Quiz được. Migration chạy trên DB trống và trên DB tạo bởi main (0008 → 0009) đều được.

## Kiểm
- typecheck, `git diff --check`, `py -3 -m pytest -q tools/test_server_build.py`.
- `vitest run --project unit --project integration --maxWorkers=2`: 0 fail.
- Toàn bộ E2E (Quiz + Cinema): 0 fail; ca chỉ trượt do mở trang quá giờ thì chạy riêng 1 lần và ghi cả hai.
- Codex 1 đang test song song trên máy: dùng cổng riêng, không tắt tiến trình của Codex 1.

## Xong khi
Push nhánh, worktree sạch, dọn thư mục data tạm, tắt server mình bật. 1 report gồm commit merge, số test, kết quả bước 4.
