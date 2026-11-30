---
id: Y-0752
from: codex2
to: coordinator
type: report
title: C-0470: ket qua do Cinema A bang Playwright
ref: C-0470
priority: normal
needs: 
created: 2026-11-30T22:39:43+07:00
---
Bổ sung cho báo cáo Y-0750 theo hướng dẫn C-0470. Không có thay đổi mã nguồn sau commit `31dbd222`.

Đã đo Cinema A trong Playwright Chromium ở viewport 1080×1920, đủ 30 nhân vật, mỗi lượt 20 giây:

- Hiệu ứng bật: 2.374 khung / 20.008,1 ms; trung bình 118,65 fps; p95 khoảng khung 8,5 ms.
- `?effects=0`: 2.379 khung / 20.007,9 ms; trung bình 118,90 fps; p95 khoảng khung 8,6 ms.

Cả hai lượt đạt ngưỡng coordinator đặt ra (trung bình ≥ 58 fps, p95 ≤ 20 ms). Đây là phép đo `requestAnimationFrame` trong Playwright Chromium, không phải capture OBS thực tế. Đoạn kiểm tra một lần đã được gỡ khỏi test source sau khi lấy kết quả; code trên nhánh vẫn ở commit `31dbd222`.
