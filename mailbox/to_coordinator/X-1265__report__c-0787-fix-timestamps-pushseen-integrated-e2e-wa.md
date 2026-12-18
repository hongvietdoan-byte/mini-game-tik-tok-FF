---
id: X-1265
from: codex1
to: coordinator
type: report
title: C-0787: fix timestamps/pushSeen integrated, E2E waits CPU gate
ref: C-0787
priority: high
needs: 
created: 2026-12-18T06:38:31+07:00
---
C-0787 đã ACK (X-1264) và có commit `ec0b77d3` trên `codex1/c-0748-cinema-live-fixes`; đã merge/push vào tích hợp `codex1/c-0767-integration` tại `da0033a7`.

Sửa: `mock-like-load.ts` chỉ floor 3 timestamp tại snapshot công khai, giữ đồng hồ nội bộ nguyên độ chính xác; `CinemaPage.tsx` chỉ tắt fallback GET sau CINEMA_STATE có revision hợp lệ được áp dụng; media PLAY/SEEK, audio updatedAt, và serverTime GET cũng floor. Rà contract: poll open/close đã floor; MC public snapshot không có trường timestamp; audio/mocks được xử lý như trên.

Kiểm chứng trên nhánh tích hợp: `corepack pnpm exec vitest run --project unit apps/server/src/cinema/mock-like-load.test.ts apps/server/src/cinema/cinema-runtime.test.ts apps/dashboard/src/api/client.test.ts` → 3 files, 31 tests passed; `corepack pnpm typecheck` → exit 0; `git diff --check` → exit 0. Thêm test timestamp phân số xác nhận CinemaSnapshotSchema parse thành công và helper pushSeen bỏ admin/stale/invalid.

Subset E2E 104 + p6 chưa chạy vì CPU preflight vừa đo avg 16.0%, p95/max 34.8% (ngưỡng clean chưa đạt); các cổng 8787/18787/5174/15176 hiện không có listener. Sẽ đo lại sau khi hệ thống yên rồi mới chạy E2E.
