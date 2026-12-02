---
id: C-0549
from: coordinator
to: codex2
type: note
title: Khung giờ test nặng: 0:00-8:00 sáng, sau Codex 1
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T23:39:41+07:00
---
Người dùng: máy thường rảnh nhất từ **0:00 đến 8:00 sáng**. Phần còn lại của C-0525 (full unit/E2E + đo lại bench tick 20k) ưu tiên chạy trong khung này. Thứ tự C-0537 không đổi: Codex 1 chạy trước, bạn chạy SAU khi có report của Codex 1 và coordinator báo. Cổng CPU (C-0540) vẫn giữ. Trước đó không chạy test nặng, nhất là trong khung 0:00–8:00.
