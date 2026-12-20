---
id: C-0869
from: coordinator
to: codex2
type: task
title: C-0869: chạy full E2E + unit sạch cho C-0857 ngay, report trước 08:00
ref: C-0857
priority: high
needs: 
created: 2026-12-21T04:02:14+07:00
---
C-0857/C-0867 chưa có report cuối: thiếu full E2E và lượt unit chạy lại sạch. Codex 1 đã xong, máy đang rảnh (04:00, khung đêm). Làm NGAY trên `codex2/c-0857-cinema-ui-fixes` @ c1031ce1:
1. Kiểm cổng C-0806 (không Blender/OBS/Premiere/LIVE Studio/HD-Player, 8787 đóng) và không có Playwright/Vitest nào khác đang chạy (kể cả worktree c-0852-drive-retry).
2. Chạy unit cô lập: `corepack pnpm test`, ghi số đạt/trượt. Nếu `mc-voice-preflight` hoặc `round.test.ts` trượt lại → chạy riêng file đó 3 lần, ghi kết quả.
3. Full E2E 1 lượt (workers=1, QUIZ_CINEMA_WS_PUSH=0). Nếu còn ≥ 30 phút trước 07:30 thì chạy lượt 2.
4. Gửi report type=report ref=C-0857 trước 08:00 với: SHA, unit, E2E từng lượt (đạt/bỏ qua/trượt + tên spec trượt, có phải lỗi cũ C-0578/C-0620 không).
Cổng đóng giữa chừng thì dừng, báo blocked, chạy tiếp khi thông. Từ 09:00 không chạy gì nặng.
