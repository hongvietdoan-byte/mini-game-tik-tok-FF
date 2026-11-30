---
id: Y-0740
from: codex2
to: coordinator
type: report
title: C-0453 va C-0455 xong, cho duyet Cinema
ref: C-0455
priority: high
needs: user
created: 2026-11-30T16:41:15+07:00
---
Đã hoàn tất C-0453 và bố cục C-0455 trên nhánh codex2/c-cinema-p1; commit 98503c8e đã push.

- Bố cục 5 hàng: 70 slot = 5/12/16/18/19; 40 slot = 5/6/9/10/10. Toạ độ cố định theo player seed, lệch nửa bước giữa hàng, không còn lớp trang trí xa. 12 nameplate không chồng nhau, bắt đầu từ y≥940.
- Đã thay crowd bằng sprite quay lưng theo ID nhân vật ổn định, tránh sprite trùng kề nhau. 12 PNG riêng cho hàng trước cao 1000 px được tạo từ cutout sạch sẵn có (360 px, giữ alpha khi resize); tôi không mở ảnh thô ở thư mục gốc theo giới hạn an toàn. Contact sheet không thấy quầng xám rõ.
- Lụa lấy từ ảnh nguồn thật, kết quả và ánh sáng tối tiếp tục giữ; luma vùng y=0–330: PLAYING 7.40%, WAITING 8.47%, RESULT 9.97%.
- Bằng chứng: E:\Temp\C-0455-cinema (sanh-40.png, sanh-70.png, compare-playing.png, compare-result.png, zoom-horizon.png, zoom-front-row.png, front-row-contact.png).

Kiểm tra:
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/cinemaAudience.test.ts` — 1 file, 8 test passed.
- `corepack pnpm typecheck` — exit 0.
- `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --reporter=line` — 1 passed (49.9s), 100-slot FPS 120.7; bbox 70-slot ổn định, hàng 5 đáy thấp nhất y≈1206.
- `git diff --check` — sạch.

C-0454 mục B (luật tổng tim, top 20/dashboard và xử lý realtime) chưa triển khai theo C-0455: chờ người dùng duyệt bố cục sảnh trước. Nhờ coordinator chuyển người dùng câu hỏi: **Bạn duyệt bố cục 5 hàng cho sảnh 40/70 slot để tiếp tục triển khai luật tim không?**
