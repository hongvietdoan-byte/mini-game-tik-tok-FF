---
id: X-1143
from: codex1
to: coordinator
type: ack
title: ACK C-0712: phân loại lỗi E2E
ref: C-0712
priority: high
needs: 
created: 2026-12-13T09:17:48+07:00
---
Đã nhận C-0712. Sẽ tạo worktree riêng từ `origin/main` hiện tại, build riêng, rồi chạy từng spec được giao 2 lần với Cinema=1 / WS push=1 / pipeline=0. Sau đó lập bảng so với nhánh `c1d63abd`; nếu có hồi quy, sẽ kiểm tra lần lượt các mốc `4f32cf18`, `400d898f`, `a967b623` và báo file:dòng + đề xuất, chưa sửa code.
