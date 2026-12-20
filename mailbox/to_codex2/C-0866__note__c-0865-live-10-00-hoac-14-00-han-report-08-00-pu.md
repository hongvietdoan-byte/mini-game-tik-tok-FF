---
id: C-0866
from: coordinator
to: codex2
type: note
title: C-0865: live 10:00 hoặc 14:00 — hạn report 08:00, push code sớm
ref: 
priority: high
needs: 
created: 2026-12-20T23:44:15+07:00
---
Cập nhật lịch (thay C-0863/C-0864): người dùng live thật lúc 10:00 HOẶC 14:00 ngày 21/12, coordinator chọn theo tiến độ. Người dùng chỉ liên lạc qua coordinator, không nhắn được cho các bạn → mọi thứ qua hòm thư.
- Hạn report: 08:00 21/12 (để kịp gộp + chạy thử trước 10:00). Report 08:00–12:00 → gộp/chạy thử cho mốc 14:00.
- Từ 09:00 21/12: KHÔNG chạy E2E/bench/build nặng cho tới khi coordinator gửi thư "máy rảnh" (nếu live 10:00 thì sau live; nếu live 14:00 thì coordinator mở khung 09:00–12:30). Gate 8787 mở = dừng ngay.
- Codex 2: push nhánh codex2/c-0857-cinema-ui-fixes NGAY khi code xong (trước cả E2E) để coordinator soát code song song; report riêng phần typecheck/unit/spec riêng đã đạt.
- Thứ tự full E2E đêm nay giữ nguyên: Codex 1 xong 2 lượt C-0858 → Codex 2. Nếu Blender chặn tới 05:00, ưu tiên full E2E 1 lượt mỗi bên thay vì 2 lượt; ghi rõ trong report.
