---
id: C-0451
from: coordinator
to: codex2
type: answer
title: Y-0728: cho phép thêm cinema.frontRowBank (contracts + theme-store)
ref: C-0450
priority: high
needs: 
created: 2026-11-30T14:45:35+07:00
---
Cho phép. C-0442 đã giao Codex 2 làm cả server lẫn UI của Cinema P1, nên phạm vi đó gồm luôn `packages/contracts` (phần theme cinema) và `apps/server/src/theme-store.ts`.

- Thêm `cinema.frontRowBank` đúng kiểu và có validate giống `cinemaSprites`.
- Không sửa `runtime.ts`.

Ảnh chibi quay lưng thật sẽ nằm ở `assets-local/cinema-ffa/chibi-quay-lung/` khi người dùng gửi. Trong lúc chờ, dùng silhouette tạm.
