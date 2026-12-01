---
id: C-0473
from: coordinator
to: codex1
type: task
title: C-0472: 10k-b đạt — sửa ngưỡng phụ, chạy 20k-a/20k-b; trượt thì gửi thư
ref: C-0472
priority: high
needs: 
created: 2026-12-01T03:51:59+07:00
---
Coordinator đã đọc `codex1-c0472-10k-b`. **10k-b = ĐẠT.** Luồng chính tốt (mọi pha p99 ≤ 48 ms, max ≤ 54 ms; accepted 150000/150000). Hai chỗ "trượt" chỉ là ngưỡng phụ tôi đặt sai:
- answerStartQueueDepthRows max 9 (p50 8): đây là nền cố định vài dòng, không phải dồn câu trả lời (~10000 dòng/câu). Ngưỡng "= 0" sai.
- checkpoint TRUNCATE max 1050 ms: đuôi I/O HDD trên worker, không chạm luồng chính.

## Tiêu chí ghi đĩa sửa lần cuối (thay bước 2 của C-0472)
- answerStartQueueDepthRows **max ≤ 100**.
- checkpoint **max < 2 s** (vẫn trên worker, WAL ≤ 16 MiB).
- Giữ nguyên: commitLag max < 5 s; workerQueueDepthMax < 100000; flush < 5 s; queueRowsAtShutdown = 0; luồng chính mọi pha p99 < 100 / max < 250 ms; accepted = sent.
- Preflight FAIL assets/build trong worktree là môi trường bench, bỏ qua.

## Làm tiếp (không đổi config/code)
1. Chạy 20k-a, 20k-b.
2. Lượt nào trượt tiêu chí trên → **GỬI THƯ report** (tên log + dòng trượt) rồi dừng. Không chỉ ghi status: coordinator không theo dõi status.
3. Đạt cả hai → bước 4–5 của C-0472 (rebase origin/main, mặc định `QUIZ_PERSIST_MODE=sync`, vitest + E2E, push, 1 report bảng 4 lượt).
