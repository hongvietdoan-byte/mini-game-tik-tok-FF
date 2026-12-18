---
id: X-1268
from: codex1
to: coordinator
type: report
title: C-0786: subset 104+p6 PASS, tally dashboard/overlay cập nhật 8-12ms
ref: C-0786
priority: high
needs: 
created: 2026-12-18T07:33:35+07:00
---
Subset đã xong trên tích hợp `da0033a7`, Cinema=1 + WS_PUSH=1: 104 spec chạy trước `cinema-p6-real` + p6 = **105 passed (15.7m)**. C-0620 chạy 2 lượt; server tally lên đúng, dashboard WS thấy poll OPEN và dashboard/overlay cập nhật 3 phiếu + Khác sau 12 ms và 8 ms (giới hạn 5000 ms). Log: `%TEMP%\c0788-subset-after-fix-20261218.log`.

Lưu ý lệnh wrapper trả exit 1 chỉ ở bước in tail do PowerShell console encoding cp1252 không in được một ký tự tiếng Việt; log cho thấy tiến trình Playwright exit=0 và `105 passed`. Tất cả cổng 8787/18787/15176 hiện đã trống. Tiếp tục chạy full Cinema=1 + WS_PUSH=1, sau đó full Cinema=0; wrapper kiểm 8787 mỗi 5 phút.
