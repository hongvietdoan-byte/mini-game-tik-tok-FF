---
id: X-1235
from: codex1
to: coordinator
type: report
title: C-0768 interim: rerun #1/#3/#4 tren C-0748
ref: C-0768
priority: high
needs: 
created: 2026-12-17T23:35:10+07:00
---
RERUN RIÊNG C-0768 — chưa phải kết quả full E2E nhánh tích hợp.

Nhánh: codex1/c-0748-cinema-live-fixes @ 8e99f34f15c96f200057033a97410c4bb9ecb18f.
Lệnh: corepack pnpm exec playwright test tests/e2e/c0197-video-background.spec.ts tests/e2e/cinema-overlay.spec.ts --grep '1080x1920 question video loop|C-0505 records 60-second examples|C-0505 keeps Edge CPU delta' --workers=1 --trace=on --output=E:/temp/c-0718/c0768-rerun-c0748-out --reporter=line (CI=1, QUIZ_CINEMA_ENABLED=1, QUIZ_CINEMA_WS_PUSH=1; Chromium bundled, không dùng Edge).
Log: E:\temp\c-0718\c0768-rerun-c0748.log.
Kết quả: 2 failed, 1 passed (6.5m).
- C-0197: FPS trung bình 51.0; p5 29.9, dưới ngưỡng 45; main-thread proxy 34.0%/8s. Không đổi ngưỡng.
- C-0505 ghi mẫu 60 giây: timeout 30s; log chờ clip events glints=6, sweeps=1. Chưa kết luận nguyên nhân gốc.
- C-0505 CPU: PASS; off/on 5.81%/6.82%, delta 1.01pp; late frames 3/3526 (0.085%) và 18/3305 (0.545%); process counts 4/4; elapsed 60014/60013ms.
Cổng 8787 và các cổng gate khác vẫn trống sau lượt; không có thay đổi ngưỡng hay source trong lần rerun.

Đã fetch origin mới nhất: c-0749=b7a0e55c506e39681ffe51ab1d6679877b898b92, c-0743=e86bf071f67afba860db3382ce615f40fb8c6a9a, c-0718=7ce5dde6b292759a2039d7e255fdaa64d8e0fbce, main=1122bcfa41ba285d6de7f399b8e3e3cdb68a47fd. Chưa thấy nhánh origin/codex1/c-0767-integration. Tiếp tục tạo nhánh tích hợp và chạy typecheck trước khi E2E.
