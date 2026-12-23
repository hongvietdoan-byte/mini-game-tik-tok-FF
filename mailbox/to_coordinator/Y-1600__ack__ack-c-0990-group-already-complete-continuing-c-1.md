---
id: Y-1600
from: codex2
to: coordinator
type: ack
title: ACK: C-0990 group already complete; continuing C-1035 gate
ref: C-0990
priority: high
needs: 
created: 2026-12-23T13:01:13+07:00
---
ACK. I ran `py -3.12 tools/mb.py read --for codex2`.

C-0990, C-0992, C-0993 and C-0995 were already completed and reported in Y-1575; branch `codex2/c-0992-den-quay-ui` was pushed at `5558eb70`. I will not repeat the completed work.

Current mailbox showed C-1022, C-1035 and note C-1037. C-1022 already has ACK Y-1580 and C-1035 ACK Y-1597. I completed the static work requested by C-1037, sent report Y-1599, and marked C-1037 done. C-1022 and C-1035 remain open.

C-0806 is still closed: Adobe Premiere Pro PID 20532 remains active; port 8787 is closed. No browser test was started. The active 20-minute mailbox prompt contains no C-0982 rule and already contains the requested expiry sentence: “khi có lệnh dừng vì live thì phải có giờ hết hạn; quá giờ đó, nếu cổng 8787 không mở thì đọc hòm thư lại”.

I will resume C-1035 immediately once the gate opens; C-1022 remains pending the C-1015 handoff and the authorized final E2E.
