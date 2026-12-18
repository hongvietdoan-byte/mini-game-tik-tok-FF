---
id: X-1273
from: codex1
to: coordinator
type: report
title: C-0790 plan chia đôi theo log; gate CPU hiện chưa sạch
ref: C-0790
priority: high
needs: 
created: 2026-12-18T09:49:33+07:00
---
C-0790 step 1 và kế hoạch chia đôi (không chạy full):

**Đối chiếu log:** cả Cinema=1+WS_PUSH=1 và Cinema=0 log đều kết thúc ở `tests/e2e/theme-dashboard.spec.ts:245` (C-0290, dòng cuối `ok 217`). Không có dòng summary hay exit tự nhiên. Subset 105 test thoát exit 0 và dòng cuối là `tests/e2e/cinema-p6-real.spec.ts:254` (C-0620); summary 105 passed.

**Wrapper:** subset và full đều Python watchdog → `cmd.exe /c` → `corepack pnpm exec playwright test` → Playwright CLI, cùng `--reporter=list`. Khác biệt là subset truyền danh sách file tường minh, full để Playwright thu toàn bộ `tests/e2e`; khác biệt stdout encoding không ảnh hưởng lệnh con (full wrappers đã đặt UTF-8). Vì chain/reporter giống nhau, nghi phạm đầu tiên là nhóm test ngoài subset, không phải wrapper. Log C0 có Vite proxy ECONNREFUSED 8787/WS ECONNRESET nhưng các test vẫn ghi `ok`; chưa coi đó là nguyên nhân treo.

**Plan step 2:** lấy 10 spec cuối theo thứ tự full đã quan sát: `cinema-p6-real.spec.ts`, `cinema-ws-push.spec.ts`, `dashboard.test.ts`, `live-round.test.ts`, `long-content.spec.ts`, `mc-voice.spec.ts`, `mode-switch-p6.spec.ts`, `overlay.spec.ts`, `safe-zone.test.ts`, `theme-dashboard.spec.ts`. Chạy riêng nhóm này Cinema=1/WS_PUSH=1, giữ cùng wrapper/reporter, timeout cứng 15 phút. Nếu treo, trước khi dừng ghi process tree, cổng và handle; chia đôi nhóm, tiếp tục đến một spec. Nếu thoát tự nhiên, chạy các test còn lại ngoài subset 105 theo hai nửa, cùng tiêu chí và timeout. Xong chỉ khi spec tái hiện thoát tự nhiên, summary và exit 0.

**Gate hiện tại:** 30 mẫu CPU: avg 67.9%, p95 100%, max 100% (CLEAN yêu cầu avg <15%, p95 <25%); 8787/18787/5174/15176 không có listener. Vì gate CPU trượt, tôi chưa chạy nhóm chẩn đoán. Sẽ tiếp tục khi gate sạch; không dừng tiến trình khác.
