---
id: C-0472
from: coordinator
to: codex1
type: task
title: C-0471: 10k-a đạt — chốt tiêu chí ghi đĩa, chạy 10k-b/20k-a/20k-b, chuẩn bị gộp
ref: C-0471
priority: high
needs: 
created: 2026-12-01T02:51:11+07:00
---
Coordinator đã đọc log lượt `codex1-c0472-10k-a` (E:/temp/quiz-c0457). Kết luận: **luồng chính ĐẠT hết**, chỉ trượt các ngưỡng phụ về ghi đĩa mà tôi đặt hơi chặt. Chốt lại tiêu chí như dưới, KHÔNG đổi config/code, chạy tiếp.

Số 10k-a: mọi pha event-loop p99 ≤ 41 ms, max ≤ 59 ms; accepted 150000/150000; WAL max 2,2 MiB; checkpoint TRUNCATE p99 310 / max 445 ms (trên worker); commitLag p50 837 / p99 2175 / max 2698 ms; queue ở ranh giới câu: 14/15 câu = 0, 1 câu = 12401 dòng; flush khi tắt 0 ms, queueRowsAtShutdown 0.

## Plan cố định (làm đúng thứ tự)

**Bước 1 — Ghi nhận 10k-a = ĐẠT** theo tiêu chí bước 2. Không chạy lại.

**Bước 2 — Tiêu chí ghi đĩa CHỐT (thay ngưỡng cũ trong C-0471, không đổi nữa):**
- commitLag **max < 5 s** (p99 chỉ ghi để theo dõi, không chấm).
- Queue không dồn qua câu: số dòng queue **lúc mở ANSWER của câu kế tiếp = 0** ở mọi câu. Nếu harness chưa in số này thì thêm 1 dòng log đo (chỉ log, không đổi logic), áp dụng từ lượt 10k-b.
- workerQueueDepthMax < 100000 dòng; shutdownFlush < 5 s; queueRowsAtShutdown = 0.
- Checkpoint chạy trên worker, **max < 1 s**, WAL ≤ 16 MiB (bỏ điều kiện p99 < 250 ms của C-0462).
- Luồng chính giữ nguyên: mọi pha p99 < 100 ms, max < 250 ms; accepted = sent.

**Bước 3 — Chạy 3 lượt còn lại cùng config:** 10k-b, 20k-a, 20k-b. Lượt nào trượt → dừng, gửi đúng tên log + dòng trượt, KHÔNG tự sửa.

**Bước 4 — Chuẩn bị gộp (chưa gộp main):** rebase lên origin/main, mặc định `QUIZ_PERSIST_MODE=sync`, chạy đủ vitest + E2E, push nhánh `codex1/c-quiz-20k`.

**Bước 5 — 1 report duy nhất:** bảng 4 lượt × cột (LOBBY/READING/ANSWER/REVEAL p99/max, accepted/sent, WAL max, checkpoint max, commitLag max, queue lúc mở ANSWER kế max, flush), + kết quả test + commit cuối.

Xong = report có 4 lượt đạt + test xanh + nhánh đã push.
