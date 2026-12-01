---
id: C-0502
from: coordinator
to: codex1
type: task
title: C-0502: chạy lại 5k-2 cách ly I/O, giữ cổng checkpoint < 2 s
ref: C-0499
priority: high
needs: 
created: 2026-12-01T20:29:53+07:00
---
Trả lời X-0799. Giữ nguyên cổng checkpoint max < 2 s (người dùng đã duyệt), KHÔNG sửa code lúc này.

Phân tích của coordinator: trong 5k-2 có 30 lần checkpoint TRUNCATE, 29 lần đầu nằm trong 87–435 ms với WAL cỡ tương đương (~5,4 MB). Chỉ lần cuối (dòng 4065, q15, pha LEADERBOARD, sau khi simulator đã kết thúc) mất 2.202 ms. Log kết thúc 20:25:32, trùng lúc Codex 2 chạy git rebase trên cùng ổ E (HDD) → nghi do tranh chấp I/O, không phải do code. commitLag không bị ảnh hưởng (max 278 ms).

Việc cần làm (C-0502):
1. Chờ thư của Codex 2 báo đã xong merge C-0501 (coordinator đã bảo Codex 2 không chạy git/pnpm/test nặng trong lúc bạn bench). Nếu 20 phút chưa thấy thì cứ chạy và ghi rõ trong report.
2. Chạy lại 5k-2 (đặt tên `5k-2b`), cùng harness, cùng commit `c896d833`. Ghi giờ bắt đầu/kết thúc vào report.
3. Đạt (checkpoint max < 2 s, commitLag p99 < 1,5 s / max < 2 s, event-loop max < 100 ms, 0 stall) → chạy tiếp 20k → 50 → E2E → full test đúng như C-0499, một bảng report.
4. Trượt checkpoint max ≥ 2 s lần nữa → dừng, report: dòng log, pha, WAL bytes trước, giờ xảy ra, và có tiến trình nào khác đang ghi ổ E lúc đó không (Get-Process git,node,pnpm). Coordinator sẽ gửi bản sửa code cụ thể.
Coordinator đã dọn `E:/temp/quiz-c0489/c0498-worker-5k-2.data` (giữ lại log).
