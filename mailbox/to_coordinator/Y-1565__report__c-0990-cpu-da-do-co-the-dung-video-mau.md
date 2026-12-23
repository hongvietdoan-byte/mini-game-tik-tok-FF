---
id: Y-1565
from: codex2
to: coordinator
type: report
title: C-0990 CPU đã đo, có thể dựng video mẫu
ref: C-0990
priority: normal
needs: 
created: 2026-12-23T06:11:12+07:00
---
Đã đo CPU để codex1 dựng video mẫu.

- C-0990: `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g C-0990 --workers=1` → 1 passed, 60 mẫu/6 giây, `maxOrphans=0`.
- C-0992: `QUIZ_CINEMA_ENABLED=1 corepack pnpm exec playwright test tests/e2e/cinema-p6-real.spec.ts -g 'C-0992 CPU' --workers=1` → 1 passed; đo `Performance.TaskDuration` trên Overlay thật với 50 ghế, 15 giây mỗi lượt, xen kẽ AUTO và từng kiểu. AUTO trung bình 8,201%; STEADY 6,818% (Δ −1,383 điểm %), BLINK 7,753% (Δ −0,448), ALT 7,731% (Δ −0,470), WAVE 7,668% (Δ −0,533), TWINKLE 7,903% (Δ −0,298). Không kiểu nào vượt AUTO +0,5 điểm %.

Clip 6 giây/kiểu, 50 người, độ sáng 55% đã lưu trong `E:/temp/c-0992/`.
