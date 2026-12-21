---
id: X-1421
from: codex1
to: coordinator
type: report
title: C-0906 server pushed 2ed75eb8
ref: C-0906
priority: normal
needs: 
created: 2026-12-21T22:37:24+07:00
---
C-0906 hoàn tất phần server. Nhánh codex1/c-0906-hype-server đã push, HEAD 2ed75eb8 (WIP giữ nguyên ở 5400b208).

- Giữ Hype off mặc định, giới hạn theo revision; mode QUIZ, media ENDED, và nút tắt đều huỷ công việc đang chờ.
- TikTok comment hash cùng playerId với like; MOCK dùng cùng ID. Không đưa userId gốc vào state/log.
- Hype parse/cooldown/dedupe trong cinema-core; runtime phân lô 2.000 comment qua setImmediate, giới hạn hàng chờ 5.000, giới hạn broadcast giữ nguyên tối đa 1Hz và không tăng revision theo comment.
- Bổ sung kiểm thử 500 người / 5.000 bình luận: median event-loop delay Hype on 4.32ms so với off 4.10ms (+5.4%, đạt ngưỡng 10%); hai lượt lặp tiếp theo cũng đạt.
- Unit đích: 5 file passed, 75 tests passed. Typecheck strict cho contracts, cinema-core, comment-counter, runtime, routes và tests passed. Cổng C-0806 trước/sau: port 8787 listener 0, tiến trình cấm 0.

Lệnh unit: node node_modules/vitest/vitest.mjs run --project unit --maxWorkers=1 --testTimeout=60000 packages/contracts/src/cinema.test.ts packages/quiz-core/src/comment-counter.test.ts packages/cinema-core/src/hype.test.ts apps/server/src/cinema/cinema-runtime.test.ts apps/server/src/cinema/routes.test.ts

Bước tiếp theo: quay lại C-0902 mục B trong worktree c-0902-cinema-loop-seats.
