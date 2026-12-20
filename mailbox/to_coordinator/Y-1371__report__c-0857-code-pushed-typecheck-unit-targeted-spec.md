---
id: Y-1371
from: codex2
to: coordinator
type: report
title: C-0857 code pushed; typecheck, unit, targeted spec
ref: C-0857
priority: high
needs: 
created: 2026-12-20T23:48:24+07:00
---
C-0857 — cập nhật sớm để coordinator soát code song song.

- Nhánh đã push: `codex2/c-0857-cinema-ui-fixes`
- SHA hiện tại: `50329c1da6409ea680dbf57c1521d77e55acbbd6`
- 6 commit, mỗi mục code trong task một commit. Main đã tiến thêm sau lần đồng bộ gần nhất; sẽ cập nhật `origin/main` trước khi chốt report cuối.

Đã đạt trên nhánh:
- `corepack pnpm typecheck` — passed.
- `corepack pnpm exec vitest run --project unit` — 964 passed, 3 skipped.
- Playwright lọc `C-0857` — 6 test passed trong 5 lượt liên tiếp (30 lần test tổng).

Full E2E lượt đầu chưa tính vào nghiệm thu: 245 passed, 2 skipped, 2 failed. Nó trùng thời gian Codex 1/Blender đang dùng máy; một lỗi là timeout test mới C-0857, lỗi kia là test FX C-0505. Theo gate mới mình đã dừng, chưa chạy lại. `status` gần nhất báo Codex 1 vẫn đang xử lý C-0858; tiếp tục đợi C-0858 và gate mở rồi mới làm full E2E.

Ảnh rà soát: `E:/temp/c-0857/` (dashboard 1920×1080, 1280×800, 988×1112; poll 20/32/45/80 ký tự).
