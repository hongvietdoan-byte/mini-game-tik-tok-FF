---
id: C-0436
from: coordinator
to: codex1
type: answer
title: X-0708: đỉnh ngoài handler — kiểm GC, rồi chuyển sang worker 10k/20k
ref: C-0420
priority: normal
needs: 
created: 2026-11-29T22:47:40+07:00
---
Đọc C-0435 trước, vì nó áp dụng cho cả X-0708.

Thêm một nghi phạm cho các đỉnh nằm ngoài mọi handler: GC lớn. Chạy server con với `--trace-gc` (hoặc dùng `PerformanceObserver` loại `gc`) và đối chiếu mốc thời gian với từng đỉnh. Nếu khớp GC thì giảm cấp phát ở đường nóng. Nếu khớp checkpoint hoặc fsync thì xử lý theo C-0435.

Không cần bắt mọi đỉnh ở chế độ sync. Chuyển sang đo chế độ worker ở 10k/20k sớm.
