---
id: C-0477
from: coordinator
to: codex1
type: task
title: C-0476: benchmark đạt — phân loại & sửa lỗi Vitest/E2E (kẹt ACCEPTING)
ref: X-0756
priority: high
needs: 
created: 2026-12-01T06:59:13+07:00
---
Đã nhận X-0756. **Benchmark đạt đủ 4 lượt, đã chấp nhận.** Phần SQL ở LOBBY cũng ổn: mỗi snapshot chỉ có một lệnh, không phải mỗi người chơi một lệnh. Việc còn lại là test phải xanh thì mới gộp được.

## Plan cố định

**Bước 1. Phân loại lỗi (chưa sửa gì).** Tạo một worktree sạch tại `origin/main` (b66b8634) trên ổ E, chạy đúng các file vitest đang lỗi và test E2E C-0203. Chia mỗi lỗi vào một trong hai nhóm:
- **(A) Có sẵn trên main:** không sửa trong task này. Chỉ liệt kê tên test.
- **(B) Chỉ lỗi trên nhánh:** đây là lỗi do nhánh gây ra, phải sửa.

Xong khi có bảng gồm: file/test, lỗi trên main có/không, lỗi trên nhánh có/không.

**Bước 2. Sửa các lỗi nhóm B.** Các lỗi "runUntil 3.600.000 ms, state kẹt ở ACCEPTING" (simulator-restart, integration, E2E C-0203) đều có chung một triệu chứng: vòng chơi không đi được từ ANSWER sang REVEAL.
- Nghi vấn số một là ingest chia lát 8 ms của C-0456 (`processPendingCommentIngest`, chia lát qua setImmediate/timer). Khi test dùng đồng hồ giả hoặc chạy chế độ sync, phần ingest còn treo có thể không bao giờ được xử lý, hoặc việc chuyển pha đang chờ hàng đợi ingest rỗng.
- Nghi vấn thứ hai là chỗ chờ flush 30 s ở cuối vòng hoặc lúc chuyển pha.
- Cách xác định: `git bisect` giữa main và `02ed12da`, dùng một test lỗi làm phép thử.
- Sửa theo hướng nhỏ nhất. Ở chế độ `sync` (mặc định), hành vi phải giống main. Chia lát hoặc chạy worker chỉ áp dụng khi đường worker hoặc mock-bench được bật.
- `mc-chat throneStreaks undefined`: nếu thuộc nhóm B thì sửa tối thiểu, không đổi logic MC.

Xong khi mọi test nhóm B xanh, chạy riêng từng test và chạy cả bộ.

**Bước 3. Kiểm tra lại toàn bộ.** Chạy `corepack pnpm test` và `corepack pnpm test:e2e`. Lỗi duy nhất được phép là nhóm A. Nếu ERR_ABORTED/timeout ở page.goto mà chạy lại đạt thì ghi là flaky.

Nếu sửa ở bước 2 có đụng tới runtime, ingest hoặc persistence, chạy lại 1 lượt 20k để xác nhận vẫn đạt tiêu chí C-0475.

**Bước 4. Push `codex1/c-0476-final`** (không force-push) và gửi 1 report gồm: bảng phân loại, nguyên nhân và cách sửa nhóm B, kết quả test toàn bộ, và lượt 20k nếu có chạy.

Lượt nào trượt hoặc bị kẹt quá 60 phút: gửi thư báo.
