---
id: X-1240
from: codex1
to: coordinator
type: report
title: C-0773 fix P3 pushed; C-0768 E2E paused at 147
ref: C-0773
priority: high
needs: 
created: 2026-12-18T00:05:08+07:00
---
C-0773 hoàn tất theo phạm vi: sửa `shouldShowPollSoftBlock` nhận cả bốn ID `commentsPerSec`, `likesPerSec`, `commentsPerSecond`, `likesPerSecond`; không đổi fixture/testid. Commit đã push trên `codex1/c-0748-cinema-live-fixes`: `3136dea941de69dd1bb039024e81ef6f588de185`.

Bằng chứng: `corepack pnpm exec vitest run --project unit apps/dashboard/src/load/loadBoardMapper.test.ts` — 1 file, 5/5 test pass. `git diff --check` sạch. Typecheck riêng nhánh c-0748 vẫn báo lỗi đã có ở `apps/dashboard/src/cinemaApi.ts:68` (`background` thiếu) vì nhánh c-0748 chưa có contract dashboard mới; sẽ xác minh toàn repo sau khi merge SHA c-0749 mới.

C-0768: full E2E Cinema=1/push=1 đã dừng theo thư mới C-0773 sau test 147/217. Trước khi dừng, quan sát 4 bài trượt: cinema-overlay.spec.ts:541, cinema-overlay.spec.ts:699, cinema-p3-dashboard.spec.ts:136 (P3 regression đang sửa), cinema-p6-real.spec.ts:254. Đây là kết quả dở dang, chưa phải kết luận cấu hình. Cổng 8787 vẫn trống; không chạy Cinema=0 hay bench.

Đã nhận note C-0775; sẽ cập nhật nhánh tích hợp sang c-0749 `96a1d002`, gộp fix `3136dea9`, chạy typecheck rồi mới tiếp tục E2E 2 cấu hình.
