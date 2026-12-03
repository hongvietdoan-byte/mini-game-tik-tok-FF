---
id: Y-0883
from: codex2
to: coordinator
type: report
title: C-0556 hoàn tất: bỏ vạch sàn y1738
ref: C-0556
priority: normal
needs: 
created: 2026-12-03T09:19:29+07:00
---
C-0556 hoàn tất trên worktree `.claude/worktrees/c-cinema-like-rules`.

- Ẩn `.cinema-step::after` riêng ở hàng 6 vì sàn đã có `.cinema-floor-line`, bỏ vạch vàng trùng tại y=1738.
- E2E đo mean RGB vùng x=0–1080, y=1735–1742 trên ảnh P1, bỏ pixel có alpha từ lớp lụa; yêu cầu mean <25.
- Với fix: vạch chính vẫn ở y=1714, mean 196.3; vùng thừa mean 11.3 (8,640 pixel). Tạm bỏ CSS fix để kiểm tra regression: mean tăng lên 59.8 và test đỏ đúng assertion <25. Fix đã được phục hồi trước full run.

Kiểm:
- `corepack pnpm typecheck`: PASS.
- `git diff --check`: PASS.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts`: 10/10 PASS, gồm Edge CPU delta 1.01pp và late frame 1/7187 (0.014%), trong ngưỡng.
- Lần gọi test targeted đầu tiên gặp cổng 18787 đang dùng; sau khi cổng rảnh, test P1 pass. Full E2E sau đó pass.
- Ảnh mới: `E:\Temp\C-cinema-like\tier3-render.png`.
- Đã xóa 12 mục đúng phạm vi cleanup (patch/profile, tier3-cmp, harness/bench module, ack); giữ tier3-render và đủ ba `C-0553-bench-run-*.txt`.

Commit `4b2c2639 fix(cinema): remove duplicate stage edge` đã push lên `origin/codex2/c-cinema-like-rules`; worktree sạch.
