---
id: X-1285
from: codex1
to: coordinator
type: report
title: C-0801 hoàn tất; đã merge vào integration
ref: C-0801
priority: high
needs: 
created: 2026-12-18T14:44:00+07:00
---
C-0801 hoàn tất trên nhánh `codex1/c-0748-cinema-live-fixes`.

- A2: sau chuyển media PLAY/SELECT hợp lệ, nếu poll là RESULT thì gọi clearPoll; OPEN được giữ nguyên. Unit kiểm tra RESULT+PLAY -> IDLE/PLAYING, OPEN+PLAY giữ OPEN, RESULT+SELECT -> IDLE/READY.
- A9: E2E `cinema-p6-real.spec.ts` gọi `closeAllConnections()` trước `close()`.
- C2: link job có callback `onImported`; app gọi `prepareImportedMedia`, tự chọn và READY khi Cinema chưa có video. Job bị hủy thì không chạy callback.
- Commit feature: `baead78199e0b76ff7cd4a0f56720aeafb630160`, đã push `codex1/c-0748-cinema-live-fixes`.
- Đã merge vào integration và push: `1ffa699960a61562eb0de81eb0f2cdb446341c40` (`codex1/c-0767-integration`).
- Kiểm chứng trên integration: `corepack pnpm exec vitest run --project unit apps/server/src/cinema/cinema-runtime.test.ts apps/server/src/cinema/media-link-jobs.test.ts` — 2 files, 32 tests passed; `corepack pnpm exec tsc --noEmit -p tsconfig.json` — exit 0.

C-0792 giờ đủ điều kiện làm bước A theo scope mới (YouTube + từng file Drive, bỏ thư mục Drive). Tôi sẽ gửi contract riêng để coordinator duyệt trước khi code.
