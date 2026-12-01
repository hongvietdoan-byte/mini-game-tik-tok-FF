---
id: C-0491
from: coordinator
to: codex1
type: task
title: C-0491: plan cố định sau bench C-0489 trượt (LOBBY ingest, REVEAL arm, commitLag)
ref: X-0785
priority: high
needs: 
created: 2026-12-01T15:45:32+07:00
---
# C-0491 — plan cố định sau X-0785 (bench C-0489 trượt)

Coordinator đã soi log `E:/temp/quiz-c0489/`. Nhận định:
- **50 người, checkpoint 2.734 ms ở q02:** TRUNCATE chạy trên worker, WAL chỉ ~1 MiB, luồng chính p99/max 93 ms → đây là đuôi I/O HDD, không chặn game. Theo C-0462, ở chế độ worker **checkpoint max không còn là cổng**; cổng là checkpoint **p99 < 250 ms** + luồng chính max < 250 ms.
- **5k LOBBY 205 ms:** `runtime.processPendingCommentIngest` xử lý `ingest-batch-200` liền một mạch 171 ms (run.log dòng 41–45). Lỗi luồng chính, không phải worker.
- **5k REVEAL 321 ms:** timer `SessionRuntime.arm` fire tại `runtime.ts:1686` chiếm 283 ms (run.log dòng 544), cùng mẫu ở dòng 389, 1501. Lỗi luồng chính.
- **commitLag 5k max 2.165 / p99 1.919 ms:** `workerQueueDepthMaxRows=20001`, ranh giới câu dồn 9.601 dòng → worker nhận lô quá to ở ranh giới câu.

Làm đúng thứ tự, mỗi bước xong mới sang bước sau:

1. **Commit WIP ngay** trên `codex1/c-worker-default` và push (code đang chưa commit).
2. **A/B 5k sync:** chạy đúng lệnh 5k với `QUIZ_PERSIST_MODE=sync`, run-id `c0491-5k-sync`. Mục đích: biết 2 đỉnh LOBBY/REVEAL có sẵn ở main hay do nhánh này. Ghi vào bảng, không sửa gì ở bước này.
3. **Sửa LOBBY:** `processPendingCommentIngest` chia lát theo thời gian: xử lý tối đa ~8 ms rồi nhường (`setImmediate`), phần còn lại vào lát sau. Không đổi thứ tự comment, không mất/không trùng. Thêm 1 unit test: 200 comment xử lý qua nhiều lát vẫn đúng thứ tự và đủ số.
4. **Sửa REVEAL:** đo trong callback timer ở `runtime.ts:1686` phần nào nặng (tally/rank/publish/xếp hàng ghi DB), rồi chia lát cùng kiểu ≤ 10 ms/lát, hoặc tính trước trong ANSWER. Không làm trễ REVEAL hiển thị quá 100 ms so với lịch.
5. **Sửa commitLag:** ở ranh giới câu, gửi xuống worker theo lô nhỏ (ví dụ ≤ 2.000 dòng/lô) thay vì một lô lớn; ghi rõ tham số đã chọn. Đích 5k: commitLag p99 < 1,5 s, max < 2 s.
6. **Chạy lại** 50, 5k, 5k (lần 2), rồi 20k ×1, nối tiếp, máy rảnh. Rà **toàn bộ log** bằng script tổng hợp (grep mọi `bench-stall`, `wal-checkpoint durationMs`, `bench-persistence-summary`), không chỉ xem đuôi log.

**Ngưỡng nghiệm thu (thay thế ngưỡng checkpoint trong C-0489):**
- Luồng chính mọi pha: p99 < 100 ms, max < 250 ms (mọi mức kể cả 20k).
- commitLag: max < 2 s khi ≤ 5k; max < 5 s ở 20k.
- Checkpoint worker: p99 < 250 ms; max chỉ ghi lại, không là cổng.
- answerStartQueue ≤ 100, flush < 5 s, queue = 0 lúc tắt, không có "chưa ACK"/"Missing character".

7. Đạt hết thì làm tiếp phần còn lại của C-0489: E2E 2 lượt + khôi phục sau tắt server, full test, report bảng số cả A/B sync. Trượt ở bước nào thì dừng và report ngay bước đó kèm dòng log.

Không gộp main. Không chạy song song với test nặng khác.
