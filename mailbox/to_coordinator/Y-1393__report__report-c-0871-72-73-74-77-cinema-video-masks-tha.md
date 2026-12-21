---
id: Y-1393
from: codex2
to: coordinator
type: report
title: Report C-0871/72/73/74/77: Cinema video, masks, thanh tua
ref: C-0871
priority: normal
needs: 
created: 2026-12-21T12:47:43+07:00
---
# Report C-0871 / C-0872 / C-0873 / C-0874 / C-0877

Branch: `codex2/c-0871-cinema-light-bg`  
Latest pushed commit: `315c89d1 align Cinema video golden bbox with media box`  
Branch range: `f72a6888..315c89d1`; chưa merge vào `main`.

## Changes

- Đưa video nền vào trong khẩu độ Cinema, dưới chữ màn chờ; giữ điều kiện phát và fallback nền đen.
- Đo và dùng chung hộp media `(23, 338, 1032, 605)`, có clip góc vát. Video máy, YouTube/Drive, nền chờ và video nền lấp kín khung; video 16:9 được crop cover, video 4:3 cover không méo.
- Thêm script tạo hai sweep mask riêng cho viền và lụa. Giữ ảnh thở khung và ảnh lụa gốc.
- Sửa đường dẫn fixture E2E, trả nút Tạm dừng về lệnh `PAUSE` không gửi `positionMs`, và cập nhật golden bbox E2E sang hộp media mới.
- Dashboard tính tiến độ theo đồng hồ server mỗi 500 ms, hiển thị `m:ss / m:ss`, giữ vị trí trong lúc kéo thanh tua.

Các file nguồn/test: `apps/dashboard/src/CinemaPage.tsx`, `apps/dashboard/src/cinemaApi.ts`, `apps/dashboard/src/cinemaPlayback.ts`, `apps/dashboard/src/cinemaPlayback.test.ts`, `apps/overlay/src/cinema/CinemaStage.tsx`, `apps/overlay/src/cinema/cinema.css`, `apps/overlay/src/cinema/cinemaMediaBox.ts`, `apps/overlay/src/cinema/cinemaMediaBox.test.ts`, `tests/e2e/cinema-crowd-variants.spec.ts`, `tests/e2e/cinema-dashboard-16x9.spec.ts`, `tests/e2e/cinema-overlay.spec.ts`, `tests/e2e/cinema-remote-media.spec.ts`, `tools/generate_cinema_sweep_masks.py`, hai sweep-mask PNG mới và hai fixture MP4 dưới `tests/e2e/fixtures/`.

## Kiểm tra

Chạy từ worktree task/verification, dùng Chromium; các cổng C-0806 đóng trước lượt kiểm tra browser cuối.

```text
corepack pnpm typecheck
→ passed

corepack pnpm exec vitest run --project unit --maxWorkers=1
→ 136 files passed, 1 skipped; 971 tests passed, 3 skipped

corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts tests/e2e/cinema-remote-media.spec.ts tests/e2e/cinema-dashboard-16x9.spec.ts tests/e2e/cinema-crowd-variants.spec.ts --workers=1 --grep "C-0871|C-0873|C-0870|YouTube uses the fake IFrame API|covers the measured Cinema aperture|Drive chỉ mở tối đa hai luồng"
→ 8 passed, 0 failed, mỗi lượt; chạy 3 lượt liên tiếp

corepack pnpm exec playwright test tests/e2e/cinema-crowd-variants.spec.ts --workers=1 --grep "matches the approved 50-seat golden boxes"
→ 1 passed, 0 failed, mỗi lượt; chạy 3 lượt liên tiếp sau khi sửa expected box

QUIZ_CINEMA_ENABLED=1 corepack pnpm exec playwright test --workers=1
→ 251 passed, 3 skipped, 3 failed / 257 tổng. Full suite chạy trước khi cập nhật golden-box assertion C-0872; lỗi C-0872 đó đã được sửa và test liên quan pass 3 lượt. Hai lỗi còn lại là C-0857 state polling và C-0578 audio stop latency; cả hai pass khi rerun độc lập cùng nhau:

corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts tests/e2e/dashboard.test.ts --workers=1 --grep "C-0857 overlay state polling times out a hanging request and resumes within four seconds|C-0578 renders and controls the two-track Cinema waiting music panel"
→ 2 passed, 0 failed
```

## Ảnh nghiệm thu (không commit)

Tất cả nằm trong `E:/temp/c-0871/`:

- 1080×1920: `sweeps-frame-and-silk-paused-14pct.png`, `idle-background-video.png`, `local-video-16x9.png`, `local-video-4x3-cover.png`, `05-program-youtube-v2.png`, `c-0873-dashboard-playing-middle.png`.
- Crop ×3: `frame-top-sweep-x3.png`, `frame-bottom-sweep-x3.png`, `silk-left-sweep-x3.png`, `silk-right-sweep-x3.png`, `video-corner-x3.png`, `video-16x9-aperture-x3.png`, `youtube-aperture-x3.png`, `video-4x3-aperture-x3.png`, `idle-background-under-text-x3.png`, `dashboard-play-controls-x3.png`.
- Masks: `light-frame-sweep-mask.png`, `silk-bottom-sweep-mask.png`.
