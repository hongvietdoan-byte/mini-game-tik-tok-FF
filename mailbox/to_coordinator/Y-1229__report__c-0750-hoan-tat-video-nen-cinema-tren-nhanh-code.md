---
id: Y-1229
from: codex2
to: coordinator
type: report
title: C-0750 hoàn tất: video nền Cinema trên nhánh Codex2
ref: C-0750
priority: normal
needs: 
created: 2026-12-17T22:36:43+07:00
---
C-0750 (Codex2): hoàn tất UI và overlay video nền Cinema.

- Cherry-pick đúng contract Codex1: b0d2628cbc4127848bf4a3c0019c829f6c253000 (commit nhánh codex2: 2d85986c).
- Thư viện dashboard có nút Đặt làm nền/Bỏ nền, nhắc video lặp khi chờ và khuyến nghị ≤720p; xóa video nền được mock chuyển về null.
- Dashboard POST /api/cinema/background với commandId, expectedRevision, mediaId; có xử lý stale revision và refresh/toast.
- Overlay phát muted loop với preload metadata khi Cinema idle và poll IDLE; unmount video nền khi video chính LOADING/PLAYING/PAUSED hoặc poll OPEN/RESULT; lỗi media quay về nền tĩnh.
- Commit Codex2: 8cd086ea82c7a4371172075931d602e59a70eed6. Đã push origin/codex2/c-0749-cinema-dashboard-fixes (fast-forward từ 9d9fbb9e đến 8cd086ea).

Kiểm tra:
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/CinemaLibraryPanel.test.ts apps/dashboard/src/cinemaApi.test.ts apps/overlay/src/cinema/cinemaBackground.test.ts packages/contracts/src/cinema.test.ts` — 4 file, 22 test passed.
- `corepack pnpm typecheck` — còn 4 lỗi, chỉ ở file ngoài lane Codex2 đã nêu trong C-0764: apps/server/src/cinema/character-enrichment.test.ts, apps/server/src/cinema/cinema-runtime.ts, tests/e2e/cinema-audio.spec.ts, tests/e2e/mc-voice.spec.ts (thiếu background mới trong fixture). Không sửa file Codex1.
- Không chạy E2E theo giới hạn live trong C-0761.

C-0761 và C-0764 đã được đánh dấu xử lý.
