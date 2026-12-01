---
id: C-0489
from: coordinator
to: codex1
type: task
title: C-0489: worker làm mặc định + tự lui về sync khi lỗi + bench 50–20k
ref: C-0487
priority: high
needs: 
created: 2026-12-01T14:31:41+07:00
---
Người dùng duyệt: đặt chế độ ghi worker làm MẶC ĐỊNH, vì lúc live không biết trước lượng người xem. Server mở lên là chạy worker luôn, không chuyển chế độ giữa chừng. Sync chỉ còn là đường lui.

Nhánh mới `codex1/c-worker-default` tạo từ origin/main. KHÔNG gộp main, coordinator gộp sau khi người dùng duyệt. Log để trên ổ E (E:/temp/quiz-c0489/), không commit log hay ảnh.

Bước 1. Đường lui khi worker hỏng
- Worker chết, throw lỗi, hoặc không phản hồi quá 10 s → Store tự chuyển sang sync cho phần còn lại của phiên.
- Các dòng còn trong hàng đợi chưa ghi thì ghi lại bằng sync, không mất, không ghi trùng (dựa vào khóa idempotent đang có).
- Chỉ warn 1 lần, ghi rõ lý do, hiện một dòng WARN trong preflight/dashboard. Game không dừng, vòng đang chạy vẫn chạy tiếp.
- Test bắt buộc:
  (a) giết worker giữa ANSWER → vòng chạy hết, mọi bình luận accepted đều có trong DB, queueRowsAtShutdown = 0;
  (b) worker treo 10 s → chuyển sync, không có đỉnh event loop > 250 ms;
  (c) worker lỗi lúc khởi động → chạy sync ngay từ đầu, preflight WARN chứ không FAIL.
- Xong khi 3 test xanh.

Bước 2. Đổi mặc định
- `apps/server/src/main.ts:46`: `QUIZ_PERSIST_MODE === 'sync' ? 'sync' : 'worker'`.
- Ghi chú trong runbook/README cách ép về sync.
- Xong khi bỏ biến môi trường thì server chạy worker, đặt `=sync` thì server chạy sync. Có test.

Bước 3. Bench chế độ worker ở quy mô nhỏ và vừa
- Chạy run_mock_round_bench với cùng cấu hình C-0476, lần lượt 50, 500, 2k, 5k khán giả. Mỗi mức 1 lượt trọn vòng, sau đó thêm 1 lượt 20k để chắc không xấu đi.
- Chạy lúc máy rảnh, mỗi lần một lượt. Không chạy chung với test nặng khác.
- Ngưỡng cho MỌI mức:
  - event loop từng pha p99 < 100 ms, max < 250 ms;
  - accepted = sent;
  - answerStartQueue ≤ 100;
  - checkpoint max < 2 s, WAL ≤ 16 MiB;
  - flush < 5 s, queueRowsAtShutdown = 0;
  - không có dòng "chưa ACK" hay "Missing character".
- Thêm ngưỡng commitLag max: ≤ 5k thì < 2 s; 20k thì ghi số đo (đã biết 5–14 s trên HDD).
- Xong khi có bảng 5 mức × các cột trên, kèm đường dẫn log.

Bước 4. Live giả lập đầy đủ
- Chạy E2E mock live 2 lượt liền với mặc định mới: sảnh đủ ghế → auto-start → hết vòng → VICTORY → vòng 2.
- Preflight PASS. Tắt server giữa chừng rồi mở lại: dữ liệu khôi phục đúng.
- Xong khi E2E xanh và có log.

Bước 5. Test toàn bộ
- `corepack pnpm typecheck`.
- `vitest run --project unit --project integration --maxWorkers=1`: lỗi MC chat có sẵn trên main thì ghi rõ.
- Playwright e2e đầy đủ.

Report: commit hash, bảng bước 3, kết quả 3 test bước 1, kết quả bước 4–5. Có mức nào trượt thì gửi thư ngay, kèm pha bị trượt và log. Không chỉ ghi status.
