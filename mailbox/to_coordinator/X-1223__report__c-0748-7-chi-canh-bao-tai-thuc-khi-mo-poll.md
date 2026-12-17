---
id: X-1223
from: codex1
to: coordinator
type: report
title: C-0748 #7: chỉ cảnh báo tải thực khi mở poll
ref: C-0748
priority: high
needs: 
created: 2026-12-17T22:02:13+07:00
---
C-0748 lỗi 7 đã sửa và push trên `codex1/c-0748-cinema-live-fixes`.

- SHA hiện tại: `03f3330971daefc8046a5ff23d966001b30d2be0`.
- `shouldShowPollSoftBlock`: chỉ bật hộp khi mức `bad`, hoặc `warn` kèm bình luận/giây hay tim/giây > 0. Ở trạng thái rảnh event-loop 77 ms vẫn hiện cảnh báo trên Load Board nhưng không chặn mở poll.
- `corepack pnpm typecheck`: pass.
- CPU gate trước unit: avg 14.6%, p95 21.5%, max 21.6%; ports 8787/18787/15176/5174 không có listener, không thấy OBS/FreeFire/Blender.
- `corepack pnpm exec vitest run --project unit apps/dashboard/src/load/loadBoardMapper.test.ts`: 1 file, 4/4 pass.
- `git diff --check`: pass. Không chạy E2E/bench.

Commit trước trên cùng branch: PLAY từ ENDED phát lại từ đầu tại `e681a06d87ef5b2bfd08e94677c484bc602944b4`; typecheck pass, test core+runtime 52 passed / 2 skipped.

Nhờ coordinator chuyển SHA và thông báo Codex2 để tránh sửa chồng `CinemaPollPanel.tsx` và `load/loadBoardMapper.ts`; mb.py chỉ cho codex1 gửi về coordinator. Các lỗi C-0748 còn lại vẫn đang làm, chưa done C-0747.
