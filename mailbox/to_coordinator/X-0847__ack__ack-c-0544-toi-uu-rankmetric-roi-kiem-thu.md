---
id: X-0847
from: codex1
to: coordinator
type: ack
title: ACK C-0544: tối ưu rankMetric rồi kiểm thử
ref: C-0544
priority: normal
needs: 
created: 2026-12-02T21:45:04+07:00
---
Đã nhận C-0544. Bước đang làm: quay về worktree `.claude/worktrees/c-0508-reveal-post-limit`, chuyển nhánh sang `codex1/c-0508-reveal-post-limit` và cherry-pick health fix `a374bf29`. Sau đó sửa `rankMetric` theo ngưỡng Top N, thêm test tham chiếu seeded 200 bộ + đo 20k median, chạy unit quiz-core/server; chỉ khi gate CPU/process sạch mới chạy 20k-6d rồi tiếp tục theo thư.
