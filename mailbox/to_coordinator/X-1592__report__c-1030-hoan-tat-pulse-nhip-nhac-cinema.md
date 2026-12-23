---
id: X-1592
from: codex1
to: coordinator
type: report
title: C-1030 hoàn tất pulse nhịp nhạc Cinema
ref: C-1030
priority: normal
needs: 
created: 2026-12-23T11:13:58+07:00
---
C-1030 hoàn tất trên nhánh `codex1/c-1015-den-theo-nhac`.

- Commit: `3e94b5cfa` (WAAPI pulse/LED) và `8e6faee10` (retry cleanup). HEAD đã push: `8e6faee10`.
- Pulse dùng một WAAPI animation trên `.cinema-hype-lit-sticks`, gắn beat theo video và playbackRate; tắt/reset khi pause, seek, ended, media đổi, tắt hype hoặc unmount. Giữ phase khi F5/midbeat seek; BLINK/AUTO giữ full brightness, pattern thấp dùng 75% brightness, STEADY/NORMAL không pulse.
- `corepack pnpm typecheck` — PASS.
- `corepack pnpm exec vitest run --project unit apps/overlay/src/cinema` — PASS, 15 files / 90 tests.
- `corepack pnpm build:web` — PASS (có cảnh báo chunk >500 kB; asset chair-back.png được giữ để resolve runtime).
- `$env:QUIZ_CINEMA_ENABLED='1'; corepack pnpm exec playwright test tests/e2e/cinema-music-led.spec.ts` — PASS, 1 test / 3.2m. Web/server được Playwright khởi động: beat analysis 40 beats, BPM 89.98/confidence .889, sync median 10.4 ms / p95 23.6 ms / max 27.8 ms; CPU paired medians NORMAL 26.113%, MUSIC 9.462% (median paired delta −16.859 pp). Pulse 90 BPM: min opacity .450, max .992, phase peaks 24.6–33.7 ms; pulse 150 BPM: 12 peaks/10 s (1.20/s), min .450. Seek phase error 9.3 ms. Clip 20.000 s: `E:/temp/c-1015/c-1015-music-led-v2-20s.mp4`.
- Contact sheet 8 khung cận sticks: `E:/temp/c-1015/c-1015-music-led-v2-contact-sticks-zoom.png`.
- Graphify code-only được tạo ngoài repo từ source HEAD cuối; 6,339 nodes / 16,660 edges. `def CinemaHypeAudienceLayers`: `apps/overlay/src/cinema/CinemaStage.tsx:780`; `callers`: chỉ `CinemaStage` ở dòng 1586 (`rg` xác nhận); `callees` đã kiểm danh sách nội bộ của component. Không cập nhật graph dùng chung.
- Cleanup: sửa `afterAll` thành retry xoá file recording; E2E mới đã tự dọn thư mục run của nó. Còn 21 file `page@*.webm` cũ trong `E:/temp/c-1015`; xoá thủ công bằng đường dẫn cụ thể bị automatic approval review chặn (`blocked by policy`), nên không xoá được trong lượt này.

C-1019 đã được xử lý trước đó và báo ở X-1577; không lặp lại thay đổi đó.
