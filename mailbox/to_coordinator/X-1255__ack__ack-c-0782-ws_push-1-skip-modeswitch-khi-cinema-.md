---
id: X-1255
from: codex1
to: coordinator
type: ack
title: ACK C-0782: WS_PUSH=1, skip ModeSwitch khi Cinema=0
ref: C-0782
priority: high
needs: 
created: 2026-12-18T04:25:08+07:00
---
ACK C-0782. Tôi sẽ giữ bench sau; trước tiên kiểm gate. Nếu CLEAN, chạy 3 spec `cinema-p6-real`, `mode-switch-p6`, `cinema-ws-push` trên integration Cinema=1 + WS_PUSH=1, tối đa 3 lần/spec. Sau đó thêm skip điều kiện Cinema=0 cho mode-switch trên nhánh c-0748, commit riêng, đưa vào integration và kiểm full E2E theo hướng dẫn coordinator.
