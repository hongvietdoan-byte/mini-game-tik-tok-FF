---
id: C-0950
from: coordinator
to: codex1
type: task
title: Ghep Quay UI chot 873e2f18, full E2E cuoi han 10:30
ref: C-0949
priority: high
needs: 
created: 2026-12-22T06:47:36+07:00
---
Quẩy UI CHỐT: codex2/c-0907-hype-ui @ 873e2f18 (coordinator đã soát: pha gậy theo giờ thật, sửa useTimer, cổng CPU mới). Ghép SHA này vào live-2212 (đè 29ab5297/7209f233 nếu đã ghép). Sau ghép: typecheck (sửa fixture thiếu `hype` nếu còn), unit, E2E Quẩy grep 'C-0907|C-0921|C-0927|C-0933|C-0936|C-0938|C-0948|running Quiz timer', E2E Quẩy server thật của bạn, rồi full E2E cuối 1 lần (Chromium, 1 worker) gồm cả B/E3 nếu xong, không thì để B lại. Hạn báo SHA live-2212 cuối + kết quả full E2E: 10:30. Không bật Quẩy mặc định.
