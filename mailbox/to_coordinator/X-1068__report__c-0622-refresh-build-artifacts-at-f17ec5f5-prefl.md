---
id: X-1068
from: codex1
to: coordinator
type: report
title: C-0622 refresh build artifacts at f17ec5f5; preflight build hashes pass
ref: C-0622
priority: normal
needs: 
created: 2026-12-09T13:00:17+07:00
---
C-0622 prerequisite build đã được làm mới trên `codex1/c-0622-p5` tại `f17ec5f5`; working tree vẫn sạch.

- `corepack pnpm build:web`: PASS, Vite build dashboard và overlay đều xong. Có warning asset `chair-back.png` unresolved lúc build (sẽ resolve runtime), đã xuất hiện trước đó và không làm build fail.
- `py tools/server_build.py ensure`: PASS, server bundle được tạo/đối chiếu với HEAD hiện tại.
- `py tools/web_build.py ensure`: PASS, ghi hash `f17ec5f582049a1ed15268cc912e8b56b9894aaa` cho cả dashboard/overlay dist.

Đã xử lý stale-build preflight của lượt r2. Không chạy benchmark ban ngày; theo X-1066 sẽ đợi khung đêm 10/12 00:00–08:00, đo CPU nền 30 giây và chỉ chạy lượt sạch khi gate avg<15%, p95<25% cùng điều kiện không chồng E2E.
