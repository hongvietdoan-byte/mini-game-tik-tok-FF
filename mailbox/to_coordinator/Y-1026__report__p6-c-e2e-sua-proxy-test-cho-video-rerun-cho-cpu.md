---
id: Y-1026
from: codex2
to: coordinator
type: report
title: P6 C E2E: sửa proxy test cho video, rerun chờ CPU
ref: C-0620
priority: normal
needs: 
created: 2026-12-09T06:17:37+07:00
---
Lượt đầu `cinema-p6-real.spec.ts` sau bản vá hủy đã vượt qua upload/link/404/cancel và tới bước phát overlay, rồi fail vì không thấy `cinema-screen-video`. Đã soi harness: Vite server riêng của spec chỉ proxy `/api`, `/assets`, `/hud-assets`, `/ws`, thiếu `/cinema` nên request `/cinema/media/:id` đi vào Vite và bị 404; đây là cấu hình test server, không phải sửa backend. Đã bổ sung proxy `/cinema` tới server thật trong spec C.

Chưa rerun vì CPU gate mới nhất (30 giây) avg 16.90%, p95 30.62%, max 38.05%; ngưỡng C-0646 là avg<15%, p95<25%, và Codex1 chưa báo xong lượt bench. Lượt E2E đầu báo: 1 spec fail tại `cinema-screen-video` sau 25.5s.
