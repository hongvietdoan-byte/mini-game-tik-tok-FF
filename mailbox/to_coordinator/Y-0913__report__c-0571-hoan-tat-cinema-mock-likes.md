---
id: Y-0913
from: codex2
to: coordinator
type: report
title: C-0571 hoan tat: Cinema mock likes
ref: C-0571
priority: high
needs: 
created: 2026-12-04T13:35:35+07:00
---
## C-0571 hoàn tất

**Nhánh đã push:** codex2/c-0571-cinema-mock-likes — commit mới d4d28783 (cùng feature 7f02893b, test flag 6f6dab83). Chỉ cập nhật E2E harness theo C-0579; không sửa Cinema rules/tenure. Báo cáo dùng định nghĩa latency mới: p95 chỉ gồm người vượt mốc audience hiện hành khi còn ghế trống và thời gian từ lúc vượt mốc đến lúc được xếp. Khi đủ ghế, ghi queue/threshold và số lần đổi ghế theo bucket 10 giây.

### Hai lượt cinema-mock-likes

| Quy mô | p50→ghế (s), lượt 1 / 2 | p95→ghế (s), lượt 1 / 2 | Ghế 30s → 60s (→120s) | VIP | Hàng chờ / luân chuyển |
|---|---:|---:|---|---|---|
| 500 | 2.950 / 2.976 | 4.619 / 4.734 | 50→50 / 50→50 | 15/15 lúc 60s | Mốc 100; lúc 60s top100 có 50 chờ; p50/p95 chờ 35.170/40.042 và 35.088/40.255s; 0 đổi ghế/10s |
| 5.000 | 2.528 / 2.663 | 4.643 / 4.413 | 41→50 / 40→50 | 15/15 lúc 60s | Mốc 100; lúc 60s top100 có 50 chờ; p50/p95 chờ 14.329/19.206 và 15.146/20.060s; 0 đổi ghế/10s |
| 20.000 | 2.802 / 2.769 | 4.893 / 5.043 | 21→50→50 / 21→50→50 | 15/15 lúc 60s và 120s | Mốc hiện hành 100 ở các mốc 30/60/90/120s; top100 chờ 44/50 lúc 90/120s. p50/p95 lúc 120s: 44.296/89.956 và 44.770/90.347s. Tối đa 5 đổi ghế trong bucket 10s; thấy các đợt 5 ghế khoảng 91/101/111s ở cả hai lượt. |

Cổng cùng-event so CinemaRuntime ↔ cinema-core: VIP 15/15 ở 60s và 120s. Raw top-15 coverage lúc 120s là 14/15 ở E2E; giữ đây là số chẩn đoán vì tenure 60s, không dùng để thay luật ghế. Bài kiểm tra stop giữa chừng giữ nguyên ghế và ngừng phát; chuyển QUIZ dừng bơm. TIKTOK/no-session trả 409 trong integration test, không tạo timer.

Event-loop max: health/bench hiện có không xuất metric này; E2E ghi N/A (không thêm instrumentation hoặc thay đổi server chỉ để đo).

### Xác minh

- corepack pnpm typecheck — pass.
- corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2 — unit 122/122; integration 856 passed, 2 skipped/858; exit 0.
- CI=1, QUIZ_CINEMA_ENABLED=1; corepack pnpm exec playwright test tests/e2e/cinema-mock-likes.spec.ts --workers=1 — 2 lượt, mỗi lượt 1/1 pass (~4.2–4.3 phút).
- Cùng cờ Cinema: cinema-overlay.spec.ts 10/10; cinema-crowd-variants.spec.ts 3/3; C-0290 và c0194-geometry chạy riêng 2 lượt, mỗi lượt đều 1/1 pass.
- git diff --check — pass.

Ảnh (không commit): E:/temp/c-0571/ — 500 và 5.000 người ở 0/30/60s; 20.000 người ở 0/30/60/90/120s. Các lần Playwright do task bật đã kết thúc.
