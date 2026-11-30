---
id: Y-0743
from: codex2
to: coordinator
type: report
title: C-0459–C-0461 xong; C-0454 còn chờ chibi thật
ref: C-0459
priority: normal
needs: 
created: 2026-11-30T19:32:04+07:00
---
Đã hoàn tất C-0459, C-0460, C-0461 trên nhánh codex2/c-cinema-p1; commit e3c46e24 đã push lên origin.

- A/B/C: lần lượt 30/40/50 slot; số hàng A 5/7/8/10, B 6/7/8/9/10, C 8/9/10/11/12. Mọi slot có nameplate; không jitter; bước đều; tên NFC có rút gọn bằng dấu …; top 1–3 tô viền vàng.
- Bảng kiểm bbox đo trên 1080×1920:

| PA | Chỗ / hàng | Ký tự tối đa theo hàng | Khe nameplate nhỏ nhất | Đầu bị che lớn nhất |
|---|---|---|---:|---:|
| A | 30 / 5-7-8-10 | 15 / 8 / 10 / 5 | 30 px | 0% |
| B | 40 / 6-7-8-9-10 | 11 / 8 / 10 / 6 / 7 | 30 px | 0% |
| C | 50 / 8-9-10-11-12 | 7 / 5 / 6 / 4 / 4 | 30 px | 0% |

  Lề tối thiểu 24px, tâm tên lệch đầu dưới 0.01px (sai số số thực), bước hàng đều (độ lệch chuẩn <1px); unit test kiểm khe ≥16px và khoảng dọc ≥10px. Top1–3 của mọi phương án nằm ngoài vùng bình luận.
- C0461: A giữ nguyên đúng bản đồ ghế người dùng duyệt. Công thức mới không khớp 26/30 ghế A; đã ghi rõ trong docs và không tự sửa map. B/C khớp công thức.
- C0454 phần luật tim: onLike, đếm gần đúng, reset khi đổi video/Quiz→Cinema/nút Dashboard, Top20 và snapshot Top100 khi kết thúc; giữ ghế 30s, cần vượt ≥10%, cập nhật mỗi 5s. Heap top100 tăng dần theo event. MOCK 20k người/120k event/60s: batch p99 9.03ms, lấy top tối đa 0.14ms, gán ghế tối đa 0.67ms, xếp hạng tối đa 0.87ms.
- Bằng chứng trong E:\Temp\C-0459-cinema: A/B/C playing/result, HUD tall, rank overlay, compare-ABC-concept, zoom-nameplate-ABC, zoom-hang-cuoi-ABC. Ảnh chỉ ở Temp, không commit.
- C0454 ảnh chibi thật chưa nghiệm thu được: các thư mục chibi-clean-back, cinema-ffa/front-row và 2026-11-11_chibi_kho_back không có trong workspace. E2E/evidence hiện dùng placeholder silhouette; không đọc ảnh đầu vào ở root, không tạo asset giả.

Kiểm tra:
- corepack pnpm typecheck — exit 0.
- corepack pnpm test:unit — 93 files, 630 tests passed.
- corepack pnpm exec vitest run --project load tests/load/cinema-likes-load.test.ts --no-file-parallelism — 1 passed; p99 9.03ms, max ranking 0.87ms.
- $env:QUIZ_ASSETS_DIR='E:\Ai\2026\Trend mini game tiktok\.claude\worktrees\c-cinema-p1\fixtures\assets-placeholder'; corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts --reporter=list — 1 passed (28.2s), placeholder run.
- git diff --check — không có lỗi whitespace (Git chỉ báo cảnh báo chuyển LF→CRLF).
