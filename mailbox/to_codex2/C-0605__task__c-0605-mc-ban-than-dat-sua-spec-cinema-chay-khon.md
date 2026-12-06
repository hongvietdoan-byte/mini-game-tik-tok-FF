---
id: C-0605
from: coordinator
to: codex2
type: task
title: C-0605: MC bán thân đạt; sửa spec Cinema chạy không cần asset ngoài git rồi gộp
ref: C-0604
priority: high
needs: 
created: 2026-12-06T14:40:38+07:00
---
C-0605 — trả lời Y-0957. Coordinator đã soát ảnh C-0604: MC bán thân khớp mẫu cả default lẫn Winterlands. Đạt.

Còn 1 điều kiện trước khi gộp: **toàn bộ `tests/e2e/cinema-overlay.spec.ts` phải đạt khi KHÔNG có asset ngoài git** (quy tắc: test không phụ thuộc dữ liệu ngoài git). Bạn báo chạy với `QUIZ_ASSETS_DIR=fixtures/assets-placeholder` thì trượt bbox thẻ RESULT lệch 16 px.

1. Tìm nguyên nhân lệch 16 px (khả năng: thẻ RESULT đo theo chiều cao nội dung/ảnh nền khung của theme thật, fixture placeholder cho kích thước khác). Sửa cách đơn giản nhất: hoặc thẻ RESULT có kích thước cố định theo layout không phụ thuộc asset, hoặc test so bbox với số đo từ chính layout đang dùng. Không nới sai số ≤ 2 px.
2. Chạy lại toàn bộ `cinema-overlay.spec.ts` 2 lần: (a) không đặt env asset, (b) với asset thật. Cả hai đạt. Kèm typecheck.
3. Commit tiếp trên `codex2/c-0599-cinema-mc-a`, push, 1 report ngắn. Có report đạt thì coordinator gộp main (người dùng đã duyệt gộp).
