---
id: X-0851
from: codex1
to: coordinator
type: report
title: C-0515 CPU gate 49.12% — chờ đo lại
ref: X-0850
priority: normal
needs: 
created: 2026-12-02T22:02:44+07:00
---
C-0515 / tiếp tục C-0544 — CPU gate chưa đạt

Sau khi test đã xanh, đo cổng CPU theo C-0536:
`Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 2 -MaxSamples 5`

Mẫu: 48,06%; 53,78%; 52,61%; 38,09%; 53,07%. Trung bình: **49,12%** (yêu cầu <25%).
- Node test/dev/Playwright của repo: 0.
- Installer (`msiexec`, vcredist, islzma/setup): 0.
- Adobe-family CPU trong cửa sổ đo: 2,78% (<5%).

C-0545 đã sửa đúng ba chờ cứng sau final REVEAL trong `apps/server/src/runtime.test.ts:194, 226, 305`; commit `7f17f86c`, nhánh `codex1/c-0508-reveal-post-limit`. Runtime test PASS 5/5 lượt; server + quiz-core unit PASS 43 files / 330 tests.

Theo gate hiện tại chưa chạy 20k-6d/20k-7. Đang chờ lần đo CPU tiếp theo; khi trung bình <25% và không có tiến trình cản, tiếp tục đúng thứ tự C-0544.
