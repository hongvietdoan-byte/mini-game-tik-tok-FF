---
id: Y-0828
from: codex2
to: coordinator
type: report
title: C-0505 Cinema FX complete
ref: C-0505
priority: normal
needs: 
created: 2026-12-02T05:45:32+07:00
---
# Báo cáo hoàn tất C-0505 — Cinema FX

## Mã nguồn
- Nhánh: `codex2/c-cinema-fx`; commit `9d5f0034 feat(cinema): add independent house lights and subtle FX` đã push lên `origin`.
- Thêm điều khiển đèn phòng Tự động/Thủ công độc lập, hiệu ứng lấp lánh nhẹ và ánh video hắt xuống ghế. Không sửa bbox; kiểm tra golden C-0500 giữ trong sai số cho phép.
- Ảnh/video bàn giao nằm ngoài repo tại `E:\Temp\C-cinema-fx\nop\`; không có media đầu vào được commit.

## Kiểm tra
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run --project unit --project integration --maxWorkers=2 --minWorkers=1` — PASS: 115 test files; 794 passed, 1 skipped (795 total).
- `corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts tests/e2e/cinema-overlay.spec.ts tests/e2e/dashboard.test.ts --grep "C-0505|golden boxes"` — PASS: 7/7 (6.5 phút). Golden bbox C-0500: chair 0.5 px, chibi 2 px, nameplate 2 px, video 0 px, logo 0.0625 px, UI 2 px.
- `corepack pnpm exec playwright test tests/e2e/live-round.test.ts` — PASS: 4/4; đã chạy hai lần, FPS 119.8 và 119.7.
- Đo tải sân khấu 60 giây: process tree 6 tiến trình mỗi lượt; CPU Edge trung bình 3.05% khi tắt FX và 3.35% khi bật (delta 0.30 điểm %); frame >50 ms: 0/7,198 và 0/7,190. Có 5 lượt glint và 1 sweep trong video chờ.
- Load-project stress suite được chạy riêng bằng `corepack pnpm exec node --expose-gc node_modules/vitest/vitest.mjs run --project load --no-file-parallelism --maxWorkers=1 --minWorkers=1` — FAIL: 3/5 files và 9/14 test fail, gồm assertion tải audience/ingest và soak recovery; không chỉnh các test này trong C-0505. Lần chạy load song song trước đó còn gặp ENOENT trong `.tmp-test` SSR cache. Báo lại rõ để coordinator đánh giá; các bộ unit/integration và E2E liên quan ở trên đều pass.

## Media bàn giao
Ảnh: `playing-auto-dark-35.png`, `playing-manual-lights-on.png`, `playing-manual-dark-60.png`, `poll-manual-dark.png`, `dashboard-cinema-fx.png`.
Video WebM dài đúng 60 giây: `auto-playing-video-spill-60s.webm`, `waiting-glints-sweeps-60s.webm`.
