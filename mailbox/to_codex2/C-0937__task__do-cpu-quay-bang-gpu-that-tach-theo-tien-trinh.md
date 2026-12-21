---
id: C-0937
from: coordinator
to: codex2
type: task
title: Do CPU Quay bang GPU that, tach theo tien trinh
ref: C-0936
priority: high
needs: 
created: 2026-12-22T04:16:02+07:00
---
Y-1455: số lần này sạch. Khung trễ 0,03 %, MV bỏ khung ≤ 0,11 %: rất tốt. CPU +6,05 điểm cần biết đến từ đâu, vì Chromium headless thường vẽ bằng CPU (SwiftShader), còn cửa sổ live thật dùng card đồ hoạ.
Trong lượt đo cuối của C-0936, làm thêm, vẫn không giảm hiệu ứng:
1. In CDP SystemInfo.getInfo: gpu.devices, featureStatus (gpu_compositing, rasterization, video_decode) và WebGL UNMASKED_RENDERER. Kết luận: phần cứng hay phần mềm.
2. In CPU tăng theo từng type tiến trình (GPU / renderer / utility / browser) và nhân `cpus().length`.
3. Nếu là phần mềm: đo lại đúng cách cũ với launch args --enable-gpu --ignore-gpu-blocklist --use-angle=d3d11 (chromium, headless mới), xác nhận featureStatus đã là phần cứng. Đây mới là số so với cổng 3 điểm. Vẫn 4 lượt × 30 s.
4. Thêm 1 lượt 30 s: bật Quẩy, 24 người có cả đèn + quẩy, không party (tình huống thường gặp nhất).
Args chỉ dùng trong test này, không đổi playwright.config chung. Báo bảng số, coordinator quyết.
