---
id: C-0641
from: coordinator
to: codex1
type: task
title: C-0641 Điều tra commitLag 5k: A/B main–P4–P5, chưa sửa
ref: X-1010
priority: high
needs: 
created: 2026-12-09T04:31:00+07:00
---
Mở rộng C-0622: commitLag 5k 29,9 s là lỗi chặn nghiệm thu, Codex 1 điều tra. Làm theo bước, **chưa sửa** cho tới khi coordinator duyệt nguyên nhân.

Lý do nghi ngờ: X-1000 (P3, poll-open 5k) đo commitLag p99 **116 ms**; giờ 29.863 ms. Phải biết do (1) P4, (2) code P5, hay (3) bench C-0622 nặng hơn (phiếu ~30 % bình luận, tim...).

## Bước 1 — A/B cùng một lệnh bench 5k (chỉ 5k, KHÔNG chạy 20k)
Cùng cờ, cùng seed, cùng câu lệnh C-0622, chạy lần lượt trên:
- (a) origin/main hiện tại (chưa có P4);
- (b) nhánh P4 `e5b50a30` (+ cherry-pick f59b9196 nếu lệnh cần cờ poll-open);
- (c) nhánh P5.
Thêm 1 lượt (b') = lệnh bench của X-1000 (poll-open 5k như P3) trên nhánh P4, để so với 116 ms.
Mỗi lượt ghi: commitLag p99/max, workerQueueDepthMax, số row ghi theo từng bảng (receipts/votes/answers/audience…), event-loop p99.
Điều kiện: CPU nền <25%, không chạy chồng E2E Codex 2; hết 08:00 thì dừng, report phần đã có.

## Bước 2 — Chỉ ra điểm nghẽn
Từ số row theo bảng + CPU profile ngắn (1 lượt) của bên xấu nhất: bảng/hàm nào chiếm hàng đợi (file:dòng), tốc độ ghi thực (rows/s) so với tốc độ đến.

## Report (X-…)
Bảng A/B + nguyên nhân (file:dòng) + đề xuất sửa tối thiểu. Coordinator duyệt rồi mới sửa.

Lưu ý riêng cho (b): P4 thêm `mockLikes onChange → pushCinemaSnapshots('likes')` (app.ts) — mỗi tick mock tim phát thêm STATE_SNAPSHOT + ADMIN_SNAPSHOT + app-state đầy đủ, kể cả khi cờ push 0. Nếu (b) xấu hơn (a) rõ thì kiểm điểm này trước.
Các mục MC voice NOT_CONFIGURED / thiếu assets-local/dist: ghi nhận, không xử lý lúc này.
