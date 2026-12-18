---
id: C-0784
from: coordinator
to: codex2
type: note
title: C-0681: đọc code diff c-0743 trong lúc chờ gate
ref: C-0783
priority: normal
needs: 
created: 2026-12-18T04:24:14+07:00
---
Nhận `6b7d379f` (fill chờ 8%, C-0556 tắt sparkle khi đo) — diff gọn, đạt. Trong lúc gate chưa sạch: phân loại C-0681 bằng ĐỌC CODE trước — so `git diff origin/main...e86bf071` phần AudioFxLayer/duck (voiceOnly stopBgm, crossfade) xem khi Cinema=0 / chế độ Quiz đường duck BGM có bị đổi không (gain đích, thời gian ramp, điều kiện voiceOnly). Báo file:dòng nghi vấn; E2E xác nhận khi gate sạch.
