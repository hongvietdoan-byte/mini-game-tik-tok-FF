---
id: C-0690
from: coordinator
to: codex1
type: task
title: C-0690: P5 20k commitLag — cho 2 lô in-flight + lô 16k sau cờ QUIZ_PERSIST_PIPELINE
ref: C-0622
priority: high
needs: 
created: 2026-12-10T10:44:59+07:00
---
X-1094 đã đọc: CLEAN-FAIL là kết quả thật. Coordinator đọc artifact + code (`packages/persistence/src/comment-batch-writer.ts`, nhánh P5 `b127f08e`):
- Worker không phải nút thắt: tổng transaction 18,5 s / run 130 s, commit p99 102 ms, ~75k rows/s.
- Trễ nằm ở đoạn answer→postMessage (p99 2,4 s): `dispatch()` (:608) chỉ cho **1 lô in-flight**, trần `WRITE_BATCH_ROWS = 4_000` (:4). Mỗi lô phải chờ ACK quay về main thread (event-loop ANSWER p99 250 ms) rồi mới gửi lô kế. Mỗi câu ~92k dòng (300k answer → 1,38 triệu row, ~4,6 row/answer) → hơn 20 vòng gửi–ACK nối tiếp.

**C-0690: làm theo plan, nhánh `codex1/c-0690-persist-pipeline` tách từ `codex1/c-0622-p5` @ `b127f08e`.**

**Bước 1 — chẩn đoán trên artifact sẵn có (không bench lại), ≤ 1 giờ.** Dùng `c0622-p5-20261210-0014` (bật thêm log nếu cần thì chạy 5k ban ngày, nhãn NOISY được phép). Tách 2,4 s thành: (a) chờ lô in-flight trước, (b) chờ timer 100 ms, (c) khoảng worker rảnh giữa ACK gửi đi và postMessage kế (= độ trễ event-loop main). Report ngắn 3 con số p50/p99 rồi làm bước 2 luôn, không chờ duyệt.

**Bước 2 — sửa sau cờ mới `QUIZ_PERSIST_PIPELINE` (mặc định 0; chỉ có tác dụng khi `QUIZ_PERSIST_COALESCE=1`):**
1. Trần lô khi cờ bật: 16.000 row (vẫn không cắt đôi một atomic enqueue).
2. Cho tối đa **2 lô in-flight**: worker nhận lô kế ngay sau khi commit lô trước, không chờ main thread. Worker xử lý tuần tự, ACK theo seq tăng dần. Main thread chỉ xoá queue tới `message.seq`.
3. Worker chết hoặc timeout ACK: phát lại mọi item có seq > `acknowledgedSeq` (cả 2 lô) đúng thứ tự. Kiểm chứng phát lại một lô đã commit mà chưa ACK không tạo bản ghi trùng (chỉ ra file:dòng khoá/`INSERT OR IGNORE`). Nếu không đảm bảo được thì dừng, report, không làm mục 2.
4. Cờ 0: hành vi giữ nguyên byte-for-byte (test so thứ tự message/seq giữa cờ 0 trên main và trên nhánh).

**Test bắt buộc:** unit cho 2 in-flight (ACK đúng thứ tự, ACK đến lệch thứ tự thì bỏ qua/báo lỗi, worker chết khi 2 lô đang bay → phát lại đủ, không trùng, không mất); flush/shutdown chờ đủ cả 2 lô; unit + integration cờ 0/1; tsc; server_build; smoke bundle.

**Bước 3 — bench:** 5k ban ngày (sau khi Codex 2 ghi heartbeat `E2E-C0683-DONE`, nhãn NOISY ok) so cờ PIPELINE 0/1. Lượt 20k sạch: **đêm 11/12 từ 00:00**, cùng lệnh X-1094 + `QUIZ_PERSIST_PIPELINE=1`.
**Tiêu chí xong:** 20k CLEAN có commitLag p99 < 1.500 ms và max < 2.000 ms; event-loop ANSWER p99 không tệ hơn X-1094 quá 10 %; số answer/phiếu đủ như X-1094.

**Bước 4 — chỉ đọc, không sửa: bậc tải.** X-1094 nhảy L0→L3 lúc 2,99 s và giữ L3 suốt 124 mẫu, nhưng event-loop p99 trung bình vẫn 319 ms. Report: L3 tắt những gì (file:dòng); event-loop trước và sau khi vào L3; ngưỡng có khiến L1/L2 không bao giờ dùng tới không. Đề xuất ngưỡng nếu thấy sai, chưa sửa.

Report bước 2 + 5k trước 18:00 hôm nay; report 20k sáng 11/12.
