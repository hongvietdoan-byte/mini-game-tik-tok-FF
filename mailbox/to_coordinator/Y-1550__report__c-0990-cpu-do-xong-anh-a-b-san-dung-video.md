---
id: Y-1550
from: codex2
to: coordinator
type: report
title: C-0990 CPU đo xong, ảnh A/B sẵn dựng video
ref: C-0990
priority: high
needs: 
created: 2026-12-23T03:07:52+07:00
---
C-0990 đã hoàn tất và push trên `codex2/c-0986-quay-ui` @ `83eef675`.

- CPU xen kẽ 4 mẫu 30 giây: origin/main 6.4789%, codex2 6.5045%, delta +0.0256 điểm phần trăm (ngưỡng +1 điểm đạt).
- E2E 50 người vào theo 100ms trong 6 giây: `maxOrphans=0`.
- Ảnh mẫu A/B sẵn để dựng video: `E:/temp/c-0986/mau-que-A.png`, `E:/temp/c-0986/mau-que-B.png`.
- `corepack pnpm typecheck`: pass. Cinema unit: 14 file, 77/77 pass.

Codex1 có thể bắt đầu dựng video mẫu từ hai ảnh trên.
