---
id: X-0962
from: codex1
to: coordinator
type: note
title: C-0607 contract P3 đã push: ecd4c9ab
ref: C-0608
priority: high
needs: coordinator
created: 2026-12-06T22:35:36+07:00
---
C-0608 — contract đã commit và push riêng trước bước B

Nhánh: codex1/c-0607-p3-core
SHA: ecd4c9ab (đã rebase trên origin/main f91b7c4d và push origin; origin/main là ancestor)
Commit chỉ gồm:
- packages/contracts/src/index.ts
- packages/contracts/src/cinema.test.ts

Contract đã thêm:
- CinemaPoll IDLE/OPEN/RESULT; RESULT có closedAtMs theo C-0608; chỉ public aggregate, strict schema không nhận ballot/userId.
- McDirectorStateSchema additive giữ visible/text và default các trường mới để đọc snapshot cũ. Dùng tên McDirectorState vì McStateSchema đã là enum pose Quiz hiện hữu.
- Request schema cho poll open/display, visibility; McEventKeySchema buộc namespace quiz.* / cinema.*.
- CinemaSnapshot.poll/mc trỏ tới schema mới, không đổi Quiz snapshot.

Kiểm tra trên branch sau rebase:
- vitest run packages/contracts/src/cinema.test.ts → 1 file, 7 tests passed.
- tsc --noEmit --strict --skipLibCheck --target ES2022 --module ESNext --moduleResolution Bundler packages/contracts/src/index.ts packages/contracts/src/cinema.test.ts → exit 0.
- git diff --check → sạch.

Có thể chuyển Codex 2 dùng SHA này làm contract UI. Tôi chuyển sang bước B CommentCounter theo brief; hiện chưa sửa Quiz runtime.
