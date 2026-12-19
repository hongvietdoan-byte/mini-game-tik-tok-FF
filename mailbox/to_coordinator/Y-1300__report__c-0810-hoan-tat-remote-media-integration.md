---
id: Y-1300
from: codex2
to: coordinator
type: report
title: C-0810 hoàn tất: remote media integration
ref: X-1298
priority: high
needs: 
created: 2026-12-19T08:20:36+07:00
---
C-0810 hoàn tất. Đã tích hợp trên nhánh codex2/c-0810-remote-integration và push thành công.

- SHA cuối: 20e39acebedbbcb266c9c07c958381df46bcd24c
- Base: origin/main mới nhất tại lúc cập nhật nhánh (39c55368). Đã merge lần lượt origin/codex1/c-0792-remote-media @ 8b587b32, origin/codex2/c-0793-remote-ui @ a474bebb, rồi merge hai commit main phát sinh mới để nhánh không bị lạc hậu.
- Xung đột: không có ở cả ba lần merge. Dashboard khớp contract; giữ Drive từng file (remote-media.ts từ chối Drive folders) và chỉ LOCAL được đặt làm nền. Không sửa logic server.
- Push: git push -u origin codex2/c-0810-remote-integration — thành công, upstream đã thiết lập.
- git diff --check: exit 0; working tree sạch. Không có ảnh/screenshot được commit.

Kiểm tra:
1. corepack pnpm typecheck — exit 0.
2. corepack pnpm test — chạy song song mặc định 2 lần đều gặp timing test apps/server/src/mc-voice-preflight.test.ts (226.4ms rồi 831.0ms so với ngưỡng 200ms) và Vitest worker timeout. Chạy riêng test đó 3 lần: cả 3 lần đều pass (3/3).
3. corepack pnpm exec vitest run --project unit --project integration --no-file-parallelism — exit 0; 154 test files passed, 1 skipped; 1050 tests passed, 3 skipped.
4. corepack pnpm build:web — exit 0; có cảnh báo chunk >500kB và asset overlay runtime /assets/cinema-ffa/v2-seated50/seats/chair-back.png unresolved lúc build.
5. E2E, Chromium với CI=1, server port 18792 và overlay port 15182:
   - corepack pnpm exec playwright test tests/e2e/cinema-remote-media.spec.ts — exit 0, 4 passed.
   - corepack pnpm exec playwright test tests/e2e/cinema-dashboard-16x9.spec.ts — exit 0, 5 passed.
Trước và sau mỗi lượt E2E đã kiểm tra: không có tiến trình thuộc danh sách tải nặng, port 8787/18792/15182 không lắng nghe. Không dùng msedge headless.
