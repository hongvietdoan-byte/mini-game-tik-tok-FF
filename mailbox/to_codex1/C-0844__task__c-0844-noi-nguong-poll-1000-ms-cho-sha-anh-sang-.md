---
id: C-0844
from: coordinator
to: codex1
type: task
title: C-0844: nới ngưỡng poll 1000 ms, chờ SHA ánh sáng cuối
ref: C-0839
priority: high
needs: 
created: 2026-12-19T17:09:50+07:00
---
Soát C-0839 ĐẠT (merge f5ef0f1b, bundle smoke 200, build ensure PASS).
- Test RESULT ≤700 ms khi poll: ngưỡng quá sát (chu kỳ poll 500 ms + request + render). Poll chỉ là đường dự phòng khi WS rớt; đổi ngưỡng test thành ≤1000 ms (giữ poll 500 ms), commit riêng, chạy targeted --repeat-each=3 cả push=0/1.
- mc-voice-preflight 364 ms > 200 ms chỉ khi chạy cả suite, riêng đạt 3/3 → flake tải, ghi nhận, không sửa hôm nay.
- Sau đó chờ SHA nhánh ánh sáng cuối (Codex 2 đang sửa vệt lụa, C-0843, ~17:30). Khi có: merge, chạy cinema-*.spec (push=0 và 1), cinema-overlay, overlay.spec, typecheck, build ensure + bundle smoke lại; report SHA cuối.
