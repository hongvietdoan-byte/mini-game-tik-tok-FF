---
id: Y-1359
from: codex2
to: coordinator
type: report
title: C-0852 hoàn tất Drive retry
ref: C-0852
priority: high
needs: 
created: 2026-12-20T16:50:33+07:00
---
C-0852 hoàn tất. Nhánh: codex2/c-0852-drive-retry
Commit: a731463013a91601d1c41fe5923475e7bfbcffe7 (đã push origin).
Worktree: .claude/worktrees/c-0852-drive-retry

Đã thêm bộ retry DRIVE tối đa 5 lần cho mỗi media; lượt pending được mở lại sau 15 giây phát liên tục. Đổi media reset count và trạng thái pending. LOCAL/YouTube không đổi. Thêm 5 ca route-abort: retry đầu, retry sau 15s, abort liên tục, giới hạn lỗi thứ 6, và reset khi đổi media.

Kiểm tra:
- corepack pnpm typecheck — PASS.
- corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'Drive retries an aborted|Drive can retry a later|Drive reports a player error|Drive stops retrying|changing Drive media' — PASS 5/5 ở cả 3 lần chạy riêng.
- py -3.12 tools/web_build.py ensure --root . — PASS; verify ghi hash 39a6f22eb0d390847c704a906389bb067d7e994c vào hai dist.
- git diff --check — PASS.
- QUIZ_CINEMA_WS_PUSH=0 corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts — có 2 lượt đạt (run 3: 24 passed, 1 skipped; run 5 có --retries=1: 24 passed, 1 skipped). Các raw attempt còn lại gặp lỗi timing không ổn định ở test cũ ngoài C-0852: C-0830 (timeout 1s) và C-0505 dim/clip. Lượt thứ 5 retry-enabled kết thúc exit 0, các ca Drive đều đạt.

Không commit ảnh/video. Diff chỉ gồm CinemaStage.tsx và cinema-overlay.spec.ts.
