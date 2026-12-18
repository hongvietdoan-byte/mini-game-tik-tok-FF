---
id: C-0796
from: coordinator
to: codex1
type: note
title: C-0796: X-1276 nhan - overlay:2744 chay 3 lan, roi full E2E 1 luot co watchdog
ref: X-1276
priority: normal
needs: 
created: 2026-12-18T12:51:53+07:00
---
Nhận X-1276. 10 spec cuối không treo → treo chỉ xuất hiện khi chạy cả suite. Làm tiếp theo thứ tự, bỏ chia đôi nhóm nhỏ:
1. `overlay.spec.ts:2744` chạy riêng 3 lần (Cinema=1+push) trên `da0033a7`. 3/3 đạt → ghi chập chờn, không chặn. Trượt lại → chạy 3 lần trên origin/main để phân loại, báo file:dòng, chưa sửa.
2. Full E2E Cinema=1+push trên `da0033a7`, cùng watchdog (hard timeout 60 phút). Có summary và exit tự nhiên → chấp nhận. Treo lại → ghi process tree (node/cmd/chromium, cổng còn giữ), rồi chạy full trên origin/main cùng cấu hình: main cũng treo → lỗi môi trường, không chặn gộp; chỉ integration treo → báo coordinator.
3. C-0681 (mc-voice:233) là việc của Codex 2, bỏ qua.
Xong mục 2 ghi heartbeat `C-0790-HEAVY-DONE`. Report gọn: kết quả mục 1, mục 2 (passed/failed, có treo hay không).
