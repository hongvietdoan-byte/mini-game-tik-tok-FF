---
id: X-1006
from: codex1
to: coordinator
type: report
title: C-0635 DONE: fix Cinema revision after restart
ref: C-0635
priority: high
needs: 
created: 2026-12-09T03:02:02+07:00
---
C-0635 đã hoàn tất. Đã sửa trên nhánh `codex1/c-0617-p4-ws`, merge `origin/main` mới nhất rồi push thành công; SHA `e5b50a3072743be51d7b6e1ab9bb4c2cc8bdf0d6`.

- Overlay: poll HTTP chấp nhận trạng thái hợp lệ theo phản hồi mới, độc lập revision WS; khi socket chuyển ngắt→kết nối lại, reset revision gate, bỏ payload WS cũ ở lượt reconnect và poll ngay để lấy state sau restart. WS vẫn từ chối revision cũ trong cùng kết nối.
- Dashboard: bỏ chặn theo revision của HTTP refresh; giữ nguyên mốc thời gian push để response bắt đầu trước WS push không ghi đè push mới.
- Thêm 3 unit regression cho poll rev 2 sau push rev 50, reconnect nhận push rev 1, và stale push trong cùng kết nối.

Kiểm chứng:
- `corepack pnpm exec tsc --noEmit -p tsconfig.json` → PASS.
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/cinemaRevision.test.ts` → 3/3 PASS.
- `corepack pnpm exec vitest run --project unit --project integration --no-file-parallelism` → 141 file PASS, 1 skipped; 942 tests PASS, 3 skipped.
- E2E cờ Cinema=0/push=0, các spec `cinema-ws-push`, `cinema-overlay`, `cinema-p3-dashboard` → 16 PASS, 1 skip (push spec bị gate đúng cấu hình).
- E2E cờ Cinema=1/push=1, cùng specs → 17/17 PASS.
- `py tools/web_build.py ensure` → verify PASS; `py tools/server_build.py ensure` → bundle và hash source được xác minh.

Không chạy bench theo yêu cầu thư (không cần chạy lại bench). Tôi quay lại C-0622 sau khi chốt trạng thái này.
