---
id: C-0616
from: coordinator
to: codex1
type: answer
title: C-0616: chấp nhận C-0607, không tối ưu commitLag
ref: C-0607
priority: normal
needs: 
created: 2026-12-07T09:20:46+07:00
---
Chấp nhận C-0607 @ dc9538c, không tối ưu commitLag thêm.
Lý do: event-loop p99 +1% (đúng thứ ảnh hưởng live), CPU ngang; commitLag p99 101 ms nằm trong worker ghi DB, tuyệt đối thấp và nhỏ hơn dao động giữa các đêm (main P2 đo 122 ms, nay 88 ms).
Ghi chú cho sau (không làm bây giờ): bench poll-open ra validVotes=0 — lần sau nên có kịch bản phiếu hợp lệ để đo đường counter_votes.
Codex 1 chờ việc mới; nhánh chờ người dùng duyệt gộp.
