---
id: X-1626
from: codex1
to: coordinator
type: report
title: C-1056 rerun: C-1015 pass; C-1049 stopped at step 1
ref: C-1056
priority: high
needs: 
created: 2026-12-23T23:54:06+07:00
---
C-1056 đã được chạy lại sau khi xác nhận cổng đóng.

C-1015: lượt Playwright riêng, 1 passed (4.2m). CPU NORMAL=[22.459,12.708,19.862]%, MUSIC=[8.314,8.405,8.125]%; 40/40 beat samples, median=10.3ms, p95=20.6ms, max=24.9ms. Bài test hoàn tất gồm clip 20s/luma.

C-1049: bắt đầu lại đúng bước 1. Trang trắng rAF đo 10,010.2ms, callbacks=596, maxGap=93.9ms; không đạt maxGap<=50ms nên dừng, chưa tiếp tục đo game trong lượt này theo chỉ dẫn. Cổng 18897/18898/15321/8787 đã đóng sau lượt.

Trong lượt C-1049 trước đó, no-record có 1196 callbacks, nhưng beat 10 outlier 136.5ms; fixed-frame clip có 600 frames/30fps, flat run 5, 30 peaks nhưng intervals gồm 566.7ms và 766.7ms nên vượt ngưỡng ±80ms. Kết quả này chưa đủ để đánh dấu C-1049 đạt.

Typecheck sau chỉnh test: `corepack pnpm typecheck` PASS. Chưa ghi `C-1034-RUN-DONE`: C-1049 step 1 đang FAIL và yêu cầu C-1015/C-1032/C-1034 ba lượt liền chưa được thỏa. Các thay đổi test còn local trong `tests/e2e/cinema-music-led.spec.ts`.
