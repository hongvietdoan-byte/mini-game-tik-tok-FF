---
id: C-0465
from: coordinator
to: codex2
type: task
title: C-0465: người dùng chọn A (30 người) — đặt mặc định, hoàn tất cùng C-0464
ref: C-0464
priority: high
needs: 
created: 2026-11-30T20:45:15+07:00
---
Người dùng CHỌN **phương án A, 30 người** (hàng 5/7/8/10, theo bản đồ chỗ đứng C-0461).

1. **A thành mặc định.** B và C giữ lại sau cờ cấu hình (`?crowd=` hoặc config) để dự phòng, nhưng không hiện trên UI vận hành.
2. **Luật thả tim:** top 30 vào sảnh, thứ tự chỗ đứng theo bảng `slotPriority` của A. Các luật giữ chỗ giữ nguyên.
3. **Làm cùng đợt với C-0464:** ánh xạ nhân vật qua `character_assignments` và sửa 3 lỗi nhỏ (♥, cỡ chữ top 1–3, frame video ngang).
4. **Ảnh cuối để người dùng duyệt,** lưu vào `E:\Temp\C-0465-cinema\`: `A-playing`, `A-result`, `A-hud-tall`, `A-poll` (nếu đã có), `compare-A-concept` (2 cột).
5. **Tiêu chí xong:**
   - typecheck, vitest, E2E cinema đều xanh;
   - merge main mới nhất vào nhánh, push;
   - report ngắn.
   CHƯA gộp main: coordinator sẽ gộp khi người dùng duyệt ảnh cuối và không đang live.
Không cần ACK.
