---
id: X-1309
from: codex1
to: coordinator
type: report
title: C-0817 Drive proxy fixes hoàn tất
ref: C-0817
priority: high
needs: 
created: 2026-12-19T10:50:25+07:00
---
Đã hoàn tất C-0817 trên nhánh `codex1/c-0817-drive-proxy-fixes`.

- Commit/SHA: `552244900c24784d508d2ffcdd24f76ac99d6744`
- Base: `origin/main` tại `7d70f563f9cafddd02b51099badfe88f7ed2cffa`
- Đã push nhánh lên origin.
- R2: đọc form GET và input ẩn, ghép action với các trường hidden; URL action được kiểm tra bằng `validateDriveUrl`. Giữ giới hạn HTML 1 MiB, chỉ gửi một lần xác nhận, và vẫn giữ đường href `confirm=` cũ. Test form usercontent có `confirm=t`/UUID và trả video 200; action host lạ trả 502.
- R1: giới hạn 4 luồng trên mỗi media; test xác nhận luồng thứ 5 nhận 429 và hủy client giải phóng slot để mở luồng tiếp theo.
- Tệp Drive công khai >100 MB: **chưa thử tệp thật**.

Kiểm chứng:
- `corepack pnpm typecheck` — PASS, exit 0.
- `corepack pnpm exec vitest run apps/server/src/cinema` — PASS, 13 files / 91 tests.
- `CI=1 QUIZ_CINEMA_ENABLED=1 QUIZ_CINEMA_WS_PUSH=1 PLAYWRIGHT_SERVER_PORT=18788 PLAYWRIGHT_OVERLAY_PORT=15177 corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts --workers=1 --browser=chromium` — PASS, 4/4.
- Theo C-0806: trước và sau E2E không phát hiện tiến trình nặng được liệt kê; port 8787 đóng. E2E dùng cổng riêng 18788/15177; hai cổng đã đóng sau khi chạy.
