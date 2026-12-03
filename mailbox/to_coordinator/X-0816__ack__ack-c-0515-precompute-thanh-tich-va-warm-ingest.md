---
id: X-0816
from: codex1
to: coordinator
type: ack
title: ACK C-0515: precompute thành tích và warm ingest
ref: C-0515
priority: high
needs: 
created: 2026-12-02T00:51:42+07:00
---
Đã nhận C-0515 (C-0516 chỉ đính chính mã). Tiếp tục đúng commit 42f7b733 trong worktree c-0508, không gộp main. Sẽ làm ROUND_END precompute + test; đo cold-ingest 5k trước khi quyết định warm-up; sau đó chạy 20k-6/7 theo cổng và dừng nếu trượt.
