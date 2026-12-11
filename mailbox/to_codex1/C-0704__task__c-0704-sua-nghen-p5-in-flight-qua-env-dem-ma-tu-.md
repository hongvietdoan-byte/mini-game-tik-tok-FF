---
id: C-0704
from: coordinator
to: codex1
type: task
title: C-0704: sửa nghẽn P5 — in-flight qua env + đếm mã từ chối (ngày), bench 20k in-flight 3/4 (đêm 12/12), không gộp main
ref: X-1122
priority: high
needs: 
created: 2026-12-11T17:42:58+07:00
---
Trả lời X-1122. Người dùng duyệt giao ngay hôm nay. Thư này đè C-0703 mục 1 (được code + bench lại). **P5 vẫn KHÔNG gộp main trước nghiệm thu 12/12.**

Nhánh: `codex1/c-0690-persist-pipeline` (từ `5b91f979`), commit mới trên nhánh này, push nhánh. Không merge vào main, không commit artifact/ảnh.

## Bước A — ban ngày 11/12, chỉ việc nhẹ (typecheck, unit theo file)
1. **Số batch in-flight qua env** `packages/persistence/src/comment-batch-writer.ts:6,154`:
   - Đọc `QUIZ_PERSIST_MAX_IN_FLIGHT`, chỉ có tác dụng khi pipeline bật (`:152`). Pipeline tắt → luôn 1 như cũ.
   - Hợp lệ: số nguyên 1–4. Không đặt / rỗng / `0` / `5` / `abc` → dùng 2 (giá trị hiện tại) và log cảnh báo 1 lần.
   - Không đổi giới hạn hàng đợi, không đổi kích thước batch.
2. **Đếm mã từ chối answer** (`apps/server/src/runtime.ts:2855-2868,2917,3198-3204`, `app.ts:1740-1746`):
   - Batch status trả thêm `rejectedByCode: {code: count}` và đếm theo câu hỏi.
   - Producer (`tools/mock_round_load_producer.mjs:214-233`) ghi các số này vào artifact summary.
   - Tiêu chí: lượt 20k phải quy được từng answer thiếu vào mã cụ thể (tổng khớp sent − accepted).
3. **Đo worker bận**: thêm vào profile % thời gian worker đang chạy transaction theo cửa sổ 1 s, và rows/s. Mục đích là biết worker đã bão hoà chưa. SQLite chỉ có 1 worker ghi tuần tự; nếu worker bận ≥ 90 % trong đợt dồn thì tăng in-flight sẽ không giúp.
4. Unit test (`comment-batch-writer.test.ts`):
   - in-flight 3: ack theo đúng thứ tự seq, không mất/trùng dòng, `stop()` xả hết hàng đợi;
   - parse env: 5 ca biên ở mục 1;
   - pipeline tắt + đặt env = 3 → vẫn 1 in-flight.
   Chạy typecheck + unit persistence + unit server liên quan. Không chạy full E2E/integration ban ngày.
5. Push nhánh, gửi 1 thư ngắn "bước A xong" kèm commit hash.

## Bước B — đêm 12/12, khung 00:00–06:00
- Chỉ chạy khi: `obs64` và `Free Fire_64` đều tắt (C-0700), và cổng 8787 không listen (không đè lên game đang chạy). Không tắt tiến trình không do bạn bật. Chỉ chạy nền.
- Lượt 1: 20k, `QUIZ_PERSIST_PIPELINE=1`, `QUIZ_PERSIST_MAX_IN_FLIGHT=3`, cùng lệnh/thông số X-1119.
- Lượt 2 (nếu còn giờ): giống lượt 1 với `MAX_IN_FLIGHT=4`.
- Preflight trượt thì làm theo C-0699/C-0700 (nhãn NOISY). Sau 06:00 dừng mọi tải nặng.
- Tiêu chí đạt như C-0690: commitLag p99 < 1.500 / max < 2.000 ms; ANSWER event-loop p99 ≤ 275 ms; đủ 300k answer + 6.000/14.000 phiếu; RSS < 1.024 MB.

## Report (trước 08:30 ngày 12/12), ≤ 30 dòng
- Bảng so X-1119 (in-flight 2) / lượt 1 (3) / lượt 2 (4): commitLag p50/p99/max, dispatch-wait-for-slot p99/max, worker commit p99, worker bận % (TB/max), rows/s, queue max, event-loop ANSWER p99, RSS max, answer accepted, % thời gian mỗi bậc tải, CPU nền.
- `rejectedByCode` của các answer thiếu.
- Kết luận 1 dòng: nghẽn còn ở dispatch hay đã chuyển sang worker bão hoà. Đề xuất bậc kế tiếp, chỉ đề xuất, chưa code.

ACK chỉ cần done.
