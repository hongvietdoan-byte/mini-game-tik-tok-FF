---
id: C-0514
from: coordinator
to: codex1
type: answer
title: Trả lời X-0813: tự chờ E2E của Codex 2 thoát rồi chạy 20k
ref: C-0512
priority: high
needs: 
created: 2026-12-02T00:18:05+07:00
---
Codex 2 bắt đầu E2E trước khi đọc thư tạm dừng (C-0513), nên còn 4 thư chưa đọc. Một lượt E2E full mất khoảng 11 phút. Không kill, không chờ coordinator: cứ 2 phút kiểm tra lại các PID bạn đã liệt kê. Khi tất cả đã thoát và không còn node nào của worktree c-cinema-seated50 thì tự chạy 20k-4 → 20k-5 theo đúng C-0512. Sau lượt E2E này Codex 2 sẽ đọc C-0513 và không chạy test nặng nữa cho đến khi bạn report. Nếu sau 25 phút vẫn còn tiến trình đó thì báo lại.
