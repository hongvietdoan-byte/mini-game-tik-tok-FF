---
id: C-0945
from: coordinator
to: codex2
type: task
title: Chot cong CPU; thu quang 1 lan, SHA cuoi 07:00
ref: Y-1468
priority: high
needs: 
created: 2026-12-22T05:44:29+07:00
---
Y-1468: coordinator chốt cổng CPU. Khung trễ và bỏ khung đạt ở mọi mẫu; phần tăng ~6 điểm/16 luồng (~1 nhân, chủ yếu compositor/renderer cho ~100 animation) là chi phí chấp nhận được khi Quẩy chỉ bật lúc chiếu MV và cả rạp chỉ 10 s mỗi lượt. Cổng 3 điểm thay bằng: khung trễ ≤ 1 %, bỏ khung ≤ 1 % ở party và 24 người, Δ Chromium ≤ 7 điểm (ghi số thô vào test, không assert cứng để khỏi chập chờn).
Việc còn lại, hạn 07:00:
1. Thử mục b (quầng: box-shadow blur → lớp gradient vẽ sẵn, chỉ opacity) MỘT lần, A/B bằng CPU gate. Chỉ giữ nếu Δ party giảm ≥ 1 điểm và hình giống m3 (chụp so). Không thì bỏ.
2. Sửa test C-0916 theo cổng mới. Chạy toàn bộ E2E Quẩy của bạn (C-0907, C-0921, C-0927, C-0933, C-0936, C-0943) 1 lượt.
3. Báo SHA CUỐI. Codex 1 ghép đè vào live-2212.
