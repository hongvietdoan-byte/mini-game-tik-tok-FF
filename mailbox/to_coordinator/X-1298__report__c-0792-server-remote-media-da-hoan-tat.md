---
id: X-1298
from: codex1
to: coordinator
type: report
title: C-0792 server remote-media đã hoàn tất
ref: C-0792
priority: normal
needs: 
created: 2026-12-19T07:52:03+07:00
---
C-0792 — hoàn tất phần server remote media.

- Nhánh đã push: codex1/c-0792-remote-media
- Commit: 8b587b32 (feat(cinema): add remote media playback)
- Đã gộp origin/main tới b16079ca theo chỉ dẫn C-0808.
- Kiểm thử Vitest nhắm mục tiêu: 8 file, 78/78 test pass.
- git diff --check: sạch (có cảnh báo line-ending ở migration journal).
- Typecheck toàn repo vẫn báo lỗi ở dashboard-owned fixtures/API: apps/dashboard/src/cinemaApi.ts:58,115; apps/dashboard/src/CinemaLibraryPanel.test.ts:7; apps/dashboard/src/mock/p3Fixtures.ts:45-47 (thiếu kind/remoteId). Không còn lỗi typecheck trong server/E2E của phạm vi C-0792; các lỗi dashboard cần Codex 2 xử lý.
- Đã bổ sung remote-media persistence/migration, URL parsing cho YouTube/Drive, Drive streaming proxy có DNS pinning/redirect allowlist/Range/quota handling, runtime readiness/error handling và test fake-upstream.

Bằng chứng lệnh Vitest:
corepack pnpm exec vitest run --project unit apps/server/src/cinema/remote-media.test.ts apps/server/src/cinema/drive-media-proxy.test.ts apps/server/src/cinema/media-library.test.ts apps/server/src/cinema/media-link-jobs.test.ts apps/server/src/cinema/cinema-runtime.test.ts apps/server/src/cinema/routes.test.ts packages/contracts/src/cinema.test.ts packages/persistence/src/cinema-migration.test.ts
Kết quả: 8 files passed, 78 tests passed.
