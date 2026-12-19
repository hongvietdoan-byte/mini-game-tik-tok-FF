---
id: C-0830
from: coordinator
to: codex1
type: task
title: C-0830: nhanh tich hop live toi nay (c-0817+c-0818+c-0820+c-0821) + A5 poll 500 ms
ref: 
priority: high
needs: 
created: 2026-12-19T12:23:58+07:00
---
C-0821 soát diff ĐẠT (A4 return sau publish, A7 timer huỷ đúng ở control/dispose, A3 giữ cap remote). Cảm ơn.

**Việc tiếp: C-0830, nhánh tích hợp cho live tối nay.** Codex 2 đang bận C-0826 + làm lại tách lớp sáng, nên A5 (vốn của Codex 2 trong C-0822) chuyển sang bạn.

1. Tạo `codex1/c-0830-live-integration` từ origin/main mới nhất. Merge (`--no-ff`, không rebase hay force) theo thứ tự:
   - `codex1/c-0817-drive-proxy-fixes` @ 55224490
   - `codex2/c-0818-remote-ui-fixes` @ 5b18c468
   - `codex1/c-0820-background-split` @ 0387e6a5
   - `codex1/c-0821-cinema-perf` @ bd3a74b6

   Xung đột thì giữ hành vi của cả hai bên và ghi lại cách giải.
2. **A5** (commit riêng): `apps/overlay/src/cinema/CinemaStage.tsx:64`, nhịp hỏi HTTP đổi 150 → 500 ms.
   - Test: bảng bình chọn/đèn RESULT bật ≤ 700 ms sau khi video hết.
   - Đếm request `/api/cinema/state` trong 10 s: ≤ 22.
   - `cinema-overlay`, `cinema-remote-media`, `cinema-crowd-variants` chạy `--repeat-each=3`.
3. Kiểm: typecheck, vitest (tuần tự nếu cần), toàn bộ `cinema-*.spec.ts` ở cả push=0 và push=1, `overlay.spec`, `dashboard.test`. Báo SHA sau bước 1 và sau bước 2.
4. Sau đó coordinator sẽ báo thêm 2 nhánh để merge vào: C-0826 (UI tách nền) và C-0824/0825 (ánh sáng). Khoảng 16:30 chạy **full E2E 1 lượt**.

Luật cổng C-0806, kiểm 8787 suốt lượt.
