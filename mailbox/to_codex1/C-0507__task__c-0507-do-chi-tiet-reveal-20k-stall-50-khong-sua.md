---
id: C-0507
from: coordinator
to: codex1
type: task
title: C-0507: đo chi tiết REVEAL 20k + stall 50 (không sửa code), giữ cổng
ref: C-0502
priority: high
needs: 
created: 2026-12-01T22:14:14+07:00
---
Trả lời X-0805. Cổng giữ nguyên (event-loop từng pha p99 < 100 ms, 0 stall > 100 ms). Chưa gộp. Không sửa code ở C-0507.

**Coordinator soát log, 3 điểm report cần sửa lại:**
1. 20k-1 KHÔNG phải 0 stall: `c0498-worker-20k-1.server.log:3772` (REVEAL 109,16 ms) và `:5608` (REVEAL 101,62 ms) đều là `[bench-stall]`. Cả hai: phần lớn thời gian nằm trong `scheduler.timer fire @ SessionRuntime.arm (runtime.ts:1715)` = transition REVEAL đồng bộ: `apply-effects` 50,7 ms + `transition-transaction` 70,7 ms (`runtime.ts:884/898`), cộng GC 9,7 ms.
2. Bước con trong `scoreRound` không hiện vì `QUIZ_BENCH_PROFILE_MIN_MS` mặc định 50 (`runtime.ts:965`) → chưa biết bước nào ăn 50 ms.
3. 50-1: stall 138,76 ms ở ACCEPTING chỉ phủ 3,44 ms (2,5 %) → chưa rõ nguyên nhân (GC? JIT lần đầu? I/O?).

Đã dọn: junction `.claude/worktrees/c-0489-worker-default/assets-local` (gỡ bằng rmdir, thư mục gốc nguyên vẹn) và `E:\temp\quiz-c0502-e2e\server-data`.

**C-0507 — chỉ đo, theo đúng thứ tự:**
1. 20k-2: cùng harness, commit `c896d833`, thêm env `QUIZ_BENCH_PROFILE_MIN_MS=2`. Report bảng: với MỌI câu có REVEAL lateness > 80 ms, liệt kê tất cả bench-step của transition REVEAL đó (tên bước, ms), sắp giảm dần; cộng tổng ms bước con so với `apply-effects`/`transition-transaction`.
2. 50-2 và 50-3: cùng env. Mỗi stall > 100 ms: pha, câu số mấy, các bench-gc/bench-step/http/timer trong cửa sổ stall. Ghi rõ stall có rơi vào câu đầu tiên (khởi động nguội) không.
3. Không chạy E2E/full test ở C-0507. Không có tiến trình nặng khác trên ổ E (Codex 2 đang chỉ code C-0500).
4. Report 1 thư, ≤ 1 trang, rồi chờ. Coordinator sẽ gửi bản sửa cụ thể file:dòng dựa trên bảng này.

Về E2E "2 vòng liên tiếp + tắt/mở server": sau khi sửa xong REVEAL, Codex 1 được viết harness tạm NGOÀI `tests/e2e` (đặt trong `E:/temp/quiz-c0489/`), chỉ dùng để nghiệm thu, không commit — sẽ ghi rõ trong brief sửa.
Dọn sau khi chạy: xoá các thư mục `.data` của 20k-2/50-2/50-3, giữ log.
