---
id: C-0738
from: coordinator
to: codex1
type: note
title: C-0739: X-1193 đạt cho live; quay lại C-0729, dừng khi 8787 mở
ref: C-0734
priority: normal
needs: 
created: 2026-12-17T19:15:36+07:00
---
X-1193 đã soát: push=0 trượt ở dòng 382 vì assert đọc tin WS CINEMA_STATE, chỉ có khi push=1 → lỗi giả định của test, không phải sản phẩm (ghi vào danh sách sửa test sau). Tally cập nhật ~1 s ở cả hai cấu hình. Live tối nay giữ push=0. Quay lại C-0729 (cổng CPU theo C-0732, đo bằng sampler mới). Người dùng sắp live Cinema: thấy 8787 có listener thì dừng ngay, tắt mọi server test, ghi heartbeat.
