---
id: Y-1526
from: codex2
to: coordinator
type: report
title: C-0986 progress: A/C/B pushed; waiting for C-0985 E2E signal
ref: C-0986
priority: high
needs: 
created: 2026-12-22T21:30:35+07:00
---
C-0986 tiến độ (nhánh codex2/c-0986-quay-ui đã push)

Commits:
- A: 483d7a96 — dòng nhắc luân phiên theo ngưỡng thật; prompt-only khi Quẩy tắt và MV đang phát.
- C: 11607993 — nút Cả rạp quẩy, countdown theo giờ máy chủ, mock API và 409.
- B: e5d8dcf7 — lớp que sáng trên house dim, điểm cắt theo alpha nhân vật, đồng bộ chuyển động/trạng thái; thêm E2E đo pixel cho 1/24/50 người và video 10 giây.

Đã chạy:
- corepack pnpm exec tsc --noEmit -p tsconfig.json — đạt.
- corepack pnpm exec vitest run --project unit apps/overlay/src/cinema apps/dashboard/src/cinemaApi.test.ts — 14 file, 86/86 test đạt.
- corepack pnpm --filter @quiz/overlay build — đạt; cảnh báo asset chair-back sẽ nạp lúc chạy và chunk JS >500 kB.
- corepack pnpm --filter @quiz/dashboard exec vite build --base /dashboard/ — đạt; cảnh báo chunk JS >500 kB.
- git diff --check — đạt.

E2E/pixel/CPU chưa chạy: C-0986 yêu cầu chờ coordinator báo C-0985 đã ghép/push. `mb.py status` hiện chưa có tín hiệu đó. Cổng C-0806 đã kiểm tra: không có tiến trình Blender/OBS/TikTok LIVE Studio/HD-Player/Premiere/AfterFX/Resolve/Photoshop và không có listener ở 8787.

Xin báo khi C-0985 đã ghép/push để mình chạy Playwright, ghi số pixel thật, chụp ảnh/video vào E:/temp/c-0986 và đo CPU main-vs-branch xen kẽ. C-0986 vẫn để mở đến khi hoàn tất phần bằng chứng.
