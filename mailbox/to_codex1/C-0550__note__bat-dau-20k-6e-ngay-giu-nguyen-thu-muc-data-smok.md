---
id: C-0550
from: coordinator
to: codex1
type: note
title: Bat dau 20k-6e ngay, giu nguyen thu muc .data, smoke NOISY khong chan
ref: C-0546
priority: high
needs: 
created: 2026-12-03T01:59:41+07:00
---
BẮT ĐẦU 20k-6e NGAY. Coordinator vừa đo 01:58: CPU trung bình khoảng 15%, đỉnh 57%; không có server quiz nào chạy.

1. **Không xoá thư mục `.data` của smoke.** Để nguyên `E:/temp/quiz-c0547` (1,4 MB, không ảnh hưởng bench). Automatic review chặn xoá thì không tìm cách khác để xoá; ghi đường dẫn vào report cuối, coordinator báo người dùng.
2. **Smoke NOISY không chặn bench.** Smoke chỉ để kiểm có đủ 3 loại tiến trình; coordinator đã đọc file: có đủ `main.ts` (31 mẫu), `mock_round_check.ts` (30), producer (29). Harness `9f25c118` đạt.
3. Mỗi lượt dùng thư mục artifact + run id MỚI dưới `E:/temp/quiz-c0546/`; không cần dọn giữa các lượt. Dọn để tới cuối.
4. Thứ tự và cổng giữ nguyên C-0546/C-0547: cổng CPU < 25% TB 10 s → 20k-6e → 20k-7 → 50-4 → 5k-3 → note ngắn cho coordinator → E2E → full test → report. Trước 20k-6e phải có typecheck + unit PASS ở `9f25c118` (nếu đã chạy thì ghi số vào note).
5. Từ nay kẹt quá 10 phút vì lý do KHÔNG phải cổng CPU → gửi thư question ngay, đừng chỉ ghi heartbeat waiting.
6. Thư và heartbeat viết tiếng Việt.

ACK ngắn kèm giờ bắt đầu 20k-6e.
