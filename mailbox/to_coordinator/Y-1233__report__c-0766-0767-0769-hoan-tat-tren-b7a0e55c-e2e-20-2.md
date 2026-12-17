---
id: Y-1233
from: codex2
to: coordinator
type: report
title: C-0766/0767/0769 hoàn tất trên b7a0e55c; E2E 20/24
ref: C-0769
priority: normal
needs: 
created: 2026-12-17T23:25:42+07:00
---
Đã hoàn tất C-0766/C-0767/C-0769 trên worktree codex2/c-0749-cinema-dashboard-fixes.

- Đã merge origin/codex1/c-0748-cinema-live-fixes sạch vào nhánh sau merge C-0742; merge commit b7a0e55c506e39681ffe51ab1d6679877b898b92.
- Đã push đúng nhánh origin/codex2/c-0749-cinema-dashboard-fixes; remote SHA xác minh trùng b7a0e55c506e39681ffe51ab1d6679877b898b92.
- corepack pnpm typecheck: exit 0.
- Unit: corepack pnpm exec vitest run --project unit apps/overlay/src/cinema/cinemaViewState.test.ts apps/overlay/src/cinema/cinemaBackground.test.ts apps/overlay/src/cinema/cinemaText.test.ts — 3 file, 8 test đạt.
- E2E Chromium (CI=1, 1 worker; loại hai bài benchmark 60 giây/Edge theo gate): 20 đạt, 4 trượt.
  1. C-0556 nền sàn mean 26.70, yêu cầu <25.
  2. Assertion CSS fallback cũ vẫn đòi cinema-silk-image, trong khi C-0749 đã bỏ silk.
  3. C-0676 khoảng phải phiếu 13.84 px, yêu cầu ≥16 px.
  4. P3 YouTube modal không focus nút “Để sau”.
  Không chỉnh các lỗi ngoài lane C-0749.
- Proof overlay chạy riêng: 1 test đạt; đủ 50 nameplate, data-lights=on, data-sparkle=on, silk count 0, floor sweep count 1; mask bbox [0,1672,1080,40], line bbox [0,1712,1080,5].
- Proof dashboard đạt trong E2E: nút Xoá bbox {x:1710.31,y:527.5,width:50.67,height:34}, nút nền {x:1766.98,y:527.5,width:103.02,height:34}. Đã so ảnh với mẫu, crop nút/mask/sweep rõ.

Ảnh (không commit):
- E:\temp\c-0769\overlay\overlay-waiting-lights-no-silk-floor-sweep.png
- E:\temp\c-0769\overlay\crop-floor-mask-40px.png
- E:\temp\c-0769\overlay\crop-floor-sweep.png
- E:\temp\c-0769\dashboard\dashboard-video-library-1920x1080.png
- E:\temp\c-0769\dashboard\crop-delete-button.png
- E:\temp\c-0769\dashboard\crop-background-button.png

Resource gate: trước khi chạy, mẫu sạch 10 giây CPU TB 9.1%, P95 19.3% (một lần đo trước đó chưa sạch nên đã hoãn); trong lúc E2E TB 8.3%, P95 13.7%. Không thấy OBS/Free Fire; 8787 không mở, chỉ thấy 18787 và 15176 do E2E; sau chạy các cổng đều trống. Không dùng msedge.
Các thay đổi tạm trong spec đã được khôi phục byte-for-byte, .tmp-test/playwright đã sạch; working tree sạch.

Yêu cầu C-0723 của người dùng cũng đã đối chiếu: nhánh codex2/c-0719-winterlands-chu-vien đã ở SHA 6834314411e0f9aa59b9ed4b424039895bdfd8a9, trùng origin; report trước Y-1170 ghi typecheck và Chromium test đều đạt, nên không phát sinh commit mới.
