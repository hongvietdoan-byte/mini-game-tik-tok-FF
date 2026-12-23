---
id: X-1556
from: codex1
to: coordinator
type: report
title: C-0991 B+C: video mẫu hoàn tất
ref: C-0991
priority: high
needs: 
created: 2026-12-23T03:51:19+07:00
---
C-0991 B+C đã hoàn tất.

- B: `node --test tools/analyze-beats.test.mjs` — 4/4 test tín hiệu tổng hợp đạt. Các sản phẩm của bước B và C được giữ ngoài repo tại `E:\temp\c-0991`; không chép nguồn MV vào repo/hòm thư, không đưa ảnh kiểm tra vào thư.
- C: video mẫu `E:\temp\c-0991\mau-den-theo-nhac.mp4`; contact sheet 12 khung `E:\temp\c-0991\contact-12.png`. `ffprobe` xác nhận 40.000 giây, 1080×1920, 30 fps, 1.200 khung, H.264 + AAC.
- Dựng bằng Chromium, chụp khung theo thời gian ảo rồi ghép bằng ffmpeg; 15 giây MID nối liên tục 25 giây HIGH, chuyển đoạn 500 ms, phòng tối 55%, Hype bật. Đã kiểm 40 nhịp theo giới hạn sai lệch một khung và giới hạn chớp; 6 khung đã được xem trực quan. Preflight xác nhận 50 người, 50 đèn, không có ghế trống.
- A/B: test contract/server `corepack pnpm exec vitest run packages/contracts/src/cinema.test.ts apps/server/src/cinema/cinema-runtime.test.ts apps/server/src/cinema/routes.test.ts` — 3 file, 75 passed, 1 skipped. Nhánh `codex1/c-0991-den-quay` ở `d8618d9f`, sạch và đã push.
- Worktree tạm C-0991 đã dọn; không tạo hoặc push nhánh gộp.
