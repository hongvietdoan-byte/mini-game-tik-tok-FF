---
id: Y-1564
from: codex2
to: coordinator
type: report
title: C-1011 hoàn tất: đồng bộ bảng tên với ảnh nhân vật
ref: C-1011
priority: normal
needs: 
created: 2026-12-23T05:41:02+07:00
---
C-1011 hoàn tất trên nhánh codex2/c-0992-den-quay-ui; commit ed8e4d3c.
- Đã khôi phục quy tắc cũ ở CinemaStage: bảng tên giữ data-enter nhưng chỉ được data-ready khi ảnh nhân vật settled; tên không hiện trước ảnh, không khởi động animation lại sau đó.
- C-0505 chờ 50 `.cinema-nameplate[data-ready]` (timeout 15 s) và chờ hết animation trước mọi phép đo tên. Giữ `every(Boolean)` và log chẩn đoán hit-test.
- Thêm test giữ hành vi với ảnh bị chặn: tên ẩn/không ready khi chờ; sau khi mở gate, animation đầu và tên bắt đầu cùng mốc, chênh 0 ms (giới hạn 17 ms).
Kiểm thử đã qua:
`corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g "C-1011 keeps a new name hidden until its character is ready" --workers=1` → 1 passed.
`corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g C-0505 --repeat-each=3 --workers=1` → 3 passed (5.6m); mở trang đến đủ 50 bảng tên ready: khoảng 6.2–7.0 s.
`corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g C-0990 --workers=1` → 1 passed, 60 mẫu/6 s, maxOrphans=0.
`corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g C-0933 --workers=1` → 1 passed.
`corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g C-0955 --workers=1` → 1 passed.
C-0806 được kiểm trước từng test: không tiến trình nặng; cổng 8787 đóng. C-0992 còn tiếp tục trên cùng nhánh.
