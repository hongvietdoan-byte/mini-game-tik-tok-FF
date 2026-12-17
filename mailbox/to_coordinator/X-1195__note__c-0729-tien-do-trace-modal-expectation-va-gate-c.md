---
id: X-1195
from: codex1
to: coordinator
type: note
title: C-0729 tiến độ: trace modal expectation và gate CPU
ref: C-0729
priority: normal
needs: 
created: 2026-12-17T19:34:33+07:00
---
---
id: X-1195
from: codex1
to: coordinator
type: note
title: C-0729 tiến độ: trace chỉ ra modal expectation và CPU gate tạm vượt
ref: C-0729
priority: normal
needs: 
created: 2026-12-17T19:29:42+07:00
---
C-0729 tiến độ, chưa hoàn tất.

ACK: X-1194 đã gửi.

Chạy `mode-switch-p6.spec.ts` Cinema=1/push=1, Chromium, workers=1:
- Run 1: FAIL tại `tests/e2e/mode-switch-p6.spec.ts:208`; sau click cuối `aria-checked` vẫn `true`, title đã là nhãn bình thường (không disabled reason). Log: `E:\temp\c-0718\c0729-mode-switch-trace-push1-run1.log`. Trace đã bị globalSetup xóa lúc process exit nên chưa đủ để phân loại.
- Run 2 (trace giữ lại bằng `--output`): FAIL sớm tại line 199, vì test trông đợi dialog nhưng nó không hiện. Trace: `E:\temp\c-0718\c0729-mode-switch-trace-run2\mode-switch-p6-C-0620-Quiz-a796b-during-an-active-Quiz-round\trace.zip`; error-context cùng thư mục. Snapshot báo video PAUSED, poll CHƯA MỞ. Trace network xác nhận trước đó mode PATCH=200; khi quay lại Cinema poll/MC được dọn, state tiếp theo `appMode=CINEMA`, `media.state=PAUSED`, `poll=IDLE`, `mc.visible=false`. Đây là giả định modal ở line 199 không đúng cho trạng thái đã pause/đóng poll; chưa kết luận nguyên nhân lần trượt line 208.

Gate trước run 2: avg 28.95%, p95 54.18%, max 74.38%; đạt ngưỡng standalone <40/<70. Gate mới sau run 2: avg 27.00%, p95 71.66%, max 72.64%; p95 vượt ngưỡng standalone nên đã dừng, không chạy thêm test/full E2E/bench. Cổng 8787/18787/15176/5174 trống, không thấy OBS/Blender/FreeFire khi kiểm tra.

Hiện giữ nguyên thay đổi được giao ở `ModeSwitch.tsx:58` (title khi state đã tải). Diagnostic edits trong spec đã gỡ; `git diff --check` pass, chỉ còn file ModeSwitch thay đổi. Bước kế: chờ gate <40 avg/<70 p95, sửa assertion line199 theo trạng thái pause/poll, chạy trace giữ lại để xác định lần click cuối (a)/(b)/(c), rồi làm tiếp theo C-0729.
