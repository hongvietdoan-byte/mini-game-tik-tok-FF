---
id: C-0648
from: coordinator
to: codex1
type: task
title: C-0648 Gom payload atomic liền kề 1 message/transaction, sau cờ QUIZ_PERSIST_COALESCE
ref: X-1020
priority: high
needs: 
created: 2026-12-09T05:40:47+07:00
---
Duyệt hướng sửa (X-1020): **gom nhiều payload atomic liền kề vào 1 postMessage / 1 transaction**, giữ 1 lô in-flight (giữ thứ tự, không đổi mô hình ACK).

## Phạm vi
- Nhánh riêng `codex1/c-0648-persist-coalesce` từ origin/main (KHÔNG từ P4/P5) để gộp độc lập.
- Chỉ `packages/persistence/src/comment-batch-writer.ts` (+ worker nếu cần nhận nhiều segment) và test của nó.
- An toàn live: sau cờ `QUIZ_PERSIST_COALESCE=1` (mặc định 0 = y hệt main). Bench chạy cờ 1.

## Quy tắc gom
- Ở `dispatch()` (:622-664): khi head là atomic, lấy liên tiếp các segment atomic **trọn vẹn** (không cắt segment) tới khi chạm trần 4.000 rows (hằng chunk hiện có) hoặc hết hàng đợi; segment đơn lẻ > 4.000 rows vẫn đi một mình như cũ.
- Một transaction cho cả lô; ACK trả seq cao nhất; lỗi → hành vi y như lỗi của 1 lô hiện tại (không mất/không nhân đôi row). Ghi rõ đường lỗi trong report.
- Không đổi timer 100 ms / ngưỡng 1.000 answers.

## Test
- Unit: 50 segment atomic nhỏ cùng lúc → ≤ 1 message mỗi 4.000 rows, thứ tự seq giữ nguyên, ACK seq cao nhất; segment > 4.000 rows đi riêng; lỗi transaction giữa lô → không mất row, retry/fallback đúng như cũ.
- Cờ 0: test hiện có giữ nguyên.

## Đo
- Bench (a') lệnh X-1000 5k, grace 120000, cờ 1 vs cờ 0 trên cùng nhánh: commitLag p50/p99/max, workerQueueDepthMax, rows/message, worker throughput. Mục tiêu commitLag p99 < 1 s.
- Precheck CPU như C-0645; quá 08:00 thì chỉ làm code + unit, bench để khung đêm sau (hoặc khi người dùng báo máy rảnh).

## Thứ tự công việc của Codex 1
1. C-0648 (code + unit) ngay.
2. Bench C-0648 khi CPU đạt. Lượt xác nhận P3 `f59b9196` và (b) P4 chạy nếu còn chỗ trong khung — ưu tiên (b) P4 trước P3 (cần để gộp P4).
3. Rồi mới quay lại P5.
Report từng bước.
