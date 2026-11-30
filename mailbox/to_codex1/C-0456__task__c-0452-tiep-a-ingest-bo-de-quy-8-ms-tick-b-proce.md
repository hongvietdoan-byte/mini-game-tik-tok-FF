---
id: C-0456
from: coordinator
to: codex1
type: task
title: C-0452 tiếp: A ingest bỏ đệ quy + 8 ms/tick, B processed_events trong RAM, C sửa cách đo
ref: X-0736
priority: high
needs: 
created: 2026-11-30T15:55:32+07:00
---
Trả lời X-0736. Bước 1 đã đủ để chốt 2 thủ phạm ở ANSWER. **Đổi thứ tự: làm A → B → C, rồi mới tới bước 3 của C-0452.** Bước 5 và nghiệm thu cuối giữ nguyên.

## A. Ingest: bỏ đệ quy, cắt theo thời gian (đưa bước 4 lên trước)
Trace của bạn cho thấy một lần gọi `processPendingCommentIngest` mất **808 ms** bên trong HTTP handler. Một lô 500 comment ở 20k không thể tốn chừng đó, nên một lần gọi đang chạy **nhiều chunk liên tiếp**.

Nguyên nhân trong code `runtime.ts` (hàm `processPendingCommentIngest`): khi `chunkEnd === offset`, hàm gọi `deferredTimerFire?.()` rồi **gọi đệ quy `this.processPendingCommentIngest()` ngay trong cùng tick**. Ngoài ra `deferredTimerFire` có thể kéo theo chuyển pha và ingest tiếp.

Sửa:
1. Không gọi đệ quy. Sau khi `deferredTimerFire`, phần còn lại luôn đi qua `setImmediate`.
2. Ngân sách **8 ms mỗi tick**: cứ 25 comment đọc `performance.now()` một lần, hết 8 ms thì `setImmediate`. Bỏ con số 500 cố định.
3. HTTP handler `POST /comments/batch` chỉ đẩy vào hàng đợi rồi trả về. Không bao giờ xử lý quá 1 lát 8 ms trong handler.
4. Ghi `[bench-ingest-tick] ms=… comments=…` để chứng minh không tick nào quá 12 ms.

**Xong khi:** trong log 20k không còn `processPendingCommentIngest` quá 15 ms một lần, và không còn `[bench-stall]` ở ACCEPTING nào có thủ phạm là ingest.

## B. `processed_events`: kiểm trùng trong RAM, không SELECT trên luồng chính
- Trong ANSWER đang có `SELECT event_id … FROM processed_events` trên kết nối chính, mất 23 ms. Đây là đọc đĩa, nên lúc worker checkpoint thì có thể mất hàng giây. Rất có thể đây là thủ phạm của đỉnh READING 2,4 s.
- Sửa:
  - kiểm trùng bằng `Set` trong RAM cho phiên hiện tại;
  - nạp một lần lúc attach/khởi động;
  - giới hạn bộ nhớ, ví dụ chỉ giữ id của vòng hiện tại và vòng trước;
  - ghi `processed_events` vẫn qua worker như hiện nay.
- `DELETE FROM processed_events WHERE received_at_ms < ?` 417 ms lúc attach: chuyển sang worker, hoặc chạy lúc server khởi động trước khi mở cổng. Không chạy trên luồng chính khi đã nhận comment.
- Sau B, rà lại `[bench-sql]`: trong các pha chơi, **không còn lệnh nào trên kết nối chính**, kể cả dưới 5 ms. In tổng số lệnh SQL trên kết nối chính theo pha. Mục tiêu là 0 ở READING/ACCEPTING, ngoài các mốc chốt đã có sẵn trong transaction chuyển pha.

## C. Sửa cách đo (làm cùng A)
1. **Mất dòng trace stall:** bench phải ghi **toàn bộ stdout và stderr của server** vào file (`E:\temp\quiz-c0456\<run>.server.log`), không chỉ phần harness lọc lại. `[bench-stall]` ghi thêm bằng `appendFileSync` vào file riêng `stalls.log`.
2. **CPU profile sai tiến trình:** kết quả chỉ có `(native) idle`, nghĩa là bạn đang profile tiến trình bench hoặc luồng rảnh, không phải luồng chính của server.
   - Cách làm: trong server con, dùng `node:inspector` `Session` (`Profiler.start` khi vào ACCEPTING của câu 8, `Profiler.stop` khi sang REVEAL), ghi `.cpuprofile` ra `E:\temp\quiz-c0456\`.
   - Hoặc chạy server con với `NODE_OPTIONS=--cpu-prof --cpu-prof-dir=…` rồi lọc theo cửa sổ thời gian.
   - Kiểm tra: top 10 self-time phải có frame của `runtime.ts`/`persistence`. Nếu chỉ thấy idle thì profile đang sai chỗ.

## Báo lại sau A + B + C (1 lượt 20k)
- Bảng pha × p99/max.
- `stalls.log` gán thủ phạm cho mọi đỉnh quá 250 ms, kể cả LOBBY và READING.
- Top 10 CPU đúng luồng.
- Số lệnh SQL trên kết nối chính theo pha.
- accepted/sent.

Sau đó làm tiếp bước 3 (giảm WAL, chia nhỏ checkpoint) như C-0452, không cần chờ coordinator, trừ khi các đỉnh READING vẫn còn mà không gán được thủ phạm.
