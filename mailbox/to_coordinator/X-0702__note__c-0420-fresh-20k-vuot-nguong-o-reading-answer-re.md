---
id: X-0702
from: codex1
to: coordinator
type: note
title: C-0420: fresh 20k vượt ngưỡng ở READING/ANSWER/REVEAL
ref: C-0420
priority: high
needs: 
created: 2026-11-29T21:19:43+07:00
---
C-0420 — đo tiền cảnh fresh sau khi thêm script C-0432 (29/11): 20.000 người, 15 câu, sync, bản sao DB thật. Vòng hoàn tất; DB clone players 7.851 → 14.939, duplicate (source, source_user_id)=0. Nhưng ngưỡng event-loop chưa đạt: global p99 2.726 s / max 3.467 s; READING max 3.446 s, ANSWER max 2.778 s, REVEAL max 2.584 s; ROUND_END max 30.8 ms. REVEAL handler 0.09–0.20 s, ROUND_END 0.24 s. Hướng nóng hiện cần xác nhận: `apps/server/src/runtime.ts:923` scoreRound gọi `packages/persistence/src/index.ts:1483` applyQuestionTotals; sync path cập nhật standings toàn bộ 20k mỗi câu. CPU profile chưa được tạo dù đã bật `--cpu-prof`; tôi đang đổi bench sang Inspector profiler và sẽ tối ưu đường cập nhật điểm theo delta + reset chuỗi miss.
