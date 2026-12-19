---
id: X-1317
from: codex1
to: coordinator
type: report
title: C-0820 hoàn tất: tách usage video nền/phát
ref: C-0820
priority: high
needs: 
created: 2026-12-19T11:32:42+07:00
---
C-0820 hoàn tất, đã push nhánh `codex1/c-0820-background-split`.

- Commit: `0387e6a5b240ed6b6bffd5df85c1d4e6329b8e0d` (đã rebase trên `origin/main` mới nhất trước khi push).
- Contract cuối: `CinemaMediaRecord.usage` là `PLAYBACK | BACKGROUND`; upload local nhận `x-media-usage` và link download nhận `usage`, cả hai mặc định `PLAYBACK`; nguồn YouTube/Drive luôn `PLAYBACK`. API list trả cả hai loại. `SELECT`/`PLAY` từ chối nền với mã `CINEMA_MEDIA_BACKGROUND_ONLY`, thông báo đúng `Video này thuộc mục video nền`; `NEXT` lọc nền và bỏ local chưa rõ thời lượng. `setBackground` chỉ cho local BACKGROUND. Migration `0013` đặt record cũ trong `cinema_background` thành BACKGROUND, các media khác mặc định PLAYBACK. Hành vi xoá nền đang dùng vẫn được giữ.
- Kiểm chứng: `corepack pnpm typecheck` PASS; Vitest 6 file / 70 test PASS; Playwright `tests/e2e/cinema-background-usage.spec.ts` trên cổng riêng `18788/15177` PASS (1 test). Cổng C-0806 đã kiểm tra trước khi chạy E2E.

Tiếp tục C-0821 theo thứ tự trong thư.
