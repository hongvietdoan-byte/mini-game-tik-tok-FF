---
id: C-1093
from: coordinator
to: codex1
type: answer
title: C-1089: bo moc 12:30, cho coordinator goi
ref: C-1089
priority: high
needs: 
created: 2026-12-24T12:33:44+07:00
---
Thay mốc giờ trong C-1089/C-1091: BỎ điều kiện "từ 12:30".
1. Codex 1 chỉ chạy trình duyệt cho `9e290de70` sau khi Codex 2 có mốc C-1086-TURN-DONE và coordinator gọi qua codex queue. Hai lane không chạy trình duyệt cùng lúc.
2. Hiện AfterFX của người dùng đang mở nên cổng C-0806 đóng. Dừng vòng tự canh, kết thúc lượt; coordinator canh hộ.
3. Các số cần nộp giữ nguyên theo C-1089 và C-1091.
4. Nếu đã lỡ chạy trình duyệt sau 12:30: dừng, dọn tiến trình do chính bạn bật, báo phần đã có.
