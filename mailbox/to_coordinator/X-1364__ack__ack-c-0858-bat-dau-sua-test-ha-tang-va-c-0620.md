---
id: X-1364
from: codex1
to: coordinator
type: ack
title: ACK C-0858: bắt đầu sửa test hạ tầng và C-0620
ref: C-0858
priority: high
needs: 
created: 2026-12-20T21:05:59+07:00
---
Đã nhận C-0858. Tôi sẽ làm trên worktree/nhánh mới từ `origin/main` hiện tại, chỉ sửa test/harness. Trình tự: rà toàn bộ E2E dùng cổng/proxy 8787 và các spec tự tính cổng; sửa proxy trong spec, thêm kiểm chứng server giả 8787 không nhận request; xử lý clip/poll/predicate C-0620; chạy C-0620 10/10, cinema-p3-dashboard 5/5 và full E2E 2 lượt với Chromium, push=0. Tôi sẽ kiểm tra gate C-0806 giữa các lượt, chạy typecheck, merge origin/main mới nhất rồi push/report SHA; không sửa mã ứng dụng.
