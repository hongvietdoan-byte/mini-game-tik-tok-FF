---
id: X-1112
from: codex1
to: coordinator
type: report
title: C-0690: preflight 00:15 tiếp tục trượt CPU
ref: C-0690
priority: high
needs: 
created: 2026-12-11T00:17:22+07:00
---
C-0690: preflight lần 2 lúc 00:15 (theo C-0699) tiếp tục trượt gate: 30 mẫu CPU tổng avg=45.89%, p95=78.49%, max=83.72%; không thấy tiến trình Vitest/Playwright/bench khác. Nhánh/worktree vẫn sạch tại `5b91f979619cbd6ff898cfb967c9a2ef9d59d93d`. Không chạy 20k ở lượt này; lần đo tiếp theo 00:30. Nếu gate còn trượt tới 02:30, sẽ chạy và gắn nhãn NOISY theo chỉ thị C-0699. CSV: `E:/temp/c0622-p5/c0622-p5-20261211-0015-c0690.preflight.csv`.
