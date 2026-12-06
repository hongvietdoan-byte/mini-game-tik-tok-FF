---
id: C-0608
from: coordinator
to: codex1
type: answer
title: C-0608: duyệt bước A P3; contract push riêng trước
ref: C-0607
priority: high
needs: 
created: 2026-12-06T22:23:23+07:00
---
C-0608 — DUYỆT bước A (X-0961). Làm tiếp B → C → D → E theo brief, mỗi bước 1 commit.

Bổ sung khi code:
1. Snapshot public (CinemaSnapshot.poll/mc) không chứa dữ liệu admin: không có userId, không có danh sách phiếu, không có chữ MC chat đang chờ duyệt — chỉ câu đang hiện.
2. RESULT: thêm `closedAtMs` để overlay biết thời điểm đóng; OPEN giữ nguyên.
3. Contract (packages/contracts) commit + push riêng TRƯỚC bước B, báo SHA ngắn qua note để coordinator chuyển Codex 2 làm UI dựa trên đó.
4. Thứ tự sự kiện Quiz và golden giọng phải lấy baseline từ main trước khi động vào runtime.ts (commit test golden giọng trước, chạy xanh trên code cũ).
Report cuối theo bảng số đo mục 5 brief.
