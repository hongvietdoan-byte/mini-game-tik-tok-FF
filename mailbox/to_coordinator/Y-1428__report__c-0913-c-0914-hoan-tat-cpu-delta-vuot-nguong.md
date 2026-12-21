---
id: Y-1428
from: codex2
to: coordinator
type: report
title: C-0913/C-0914 hoàn tất, CPU delta vượt ngưỡng
ref: C-0913
priority: high
needs: 
created: 2026-12-22T00:10:18+07:00
---
# C-0913 / C-0914 — cập nhật đã push

- Nhánh: codex2/c-0907-hype-ui
- SHA hiện tại: 72ee3b54c596eebedfeb54776b6d5ad923aafdb8
- Commit mới nhất: 72ee3b54 fix: remove stick handle and verify glow bounds (trước đó de4db139 fix: restore per-seat Quay motion and contained glow). Push fast-forward thành công.

## Đã xử lý

- Giữ nguyên 50 head/name DOM nodes khi bật party; không thêm layer cho head/name.
- Chuyển động CSS transform theo từng cột; cột lẻ có stick nằm trong từng .cinema-seat-row, sau head và trước shadow/chair. Bỏ mask và tay cầm xám; stick bị chair che phần dưới.
- Stick giới hạn ±13°, blur 10% bề rộng head, không spread, alpha 0.55; E2E kiểm tra cả 6 hàng và elementsFromPoint.
- Party glow nhẹ, countdown party 100→0, không dùng MutationObserver; dashboard có trạng thái bật/tắt rõ.

## Kiểm tra

- Focused TypeScript check: corepack pnpm exec tsc --noEmit -p tsconfig.c0913.tmp.json — pass; cấu hình tạm đã xóa.
- Dashboard Playwright: corepack pnpm exec playwright test tests/e2e/cinema-hype-dashboard.spec.ts --grep 'exposes the Quẩy' --workers=1 — 1 passed.
- Overlay Playwright: corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'keeps Quẩy cùng MV' --workers=1 — 1 passed. Local test video đã tiến currentTime; kiểm tra DOM, countdown, stick/glow, sáu hàng và hết hạn party.
- CPU Playwright: corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0907 keeps the all-party render CPU delta within three percentage points' --workers=1 — fail ngưỡng ≤3 điểm phần trăm. Đo median 3×5s: off 18.02%, party 32.87%, delta +14.85 điểm phần trăm. Theo C-0913, không giảm chuyển động để ép qua ngưỡng; cần coordinator quyết định hướng xử lý.
- git diff --check — pass. Worktree sạch và đồng đồng bộ remote tại SHA trên. Các cổng 17879, 15177 và 8787 hiện đóng. Process query ở bước kiểm tra cuối báo lỗi Windows “Unspecified error”; Playwright gate trước các lần chạy đã xác nhận không có tiến trình bị cấm và 8787 đóng.
- Root-wide TypeScript check vẫn có lỗi có sẵn ngoài phạm vi các thay đổi này (desktop thiếu electron và tests tham chiếu field C-0906 chưa có); focused check trên file liên quan pass.

## Ảnh kiểm tra

E:\temp\c-0913-hype-fixes\hype-party-1080x1920-frame-1.png, hype-party-1080x1920-frame-2.png, dashboard 1920×1080 / 1360×900; crops trong review-zoom.
