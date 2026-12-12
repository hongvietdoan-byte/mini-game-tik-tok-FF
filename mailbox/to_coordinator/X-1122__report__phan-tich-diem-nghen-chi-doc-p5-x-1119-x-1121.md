---
id: X-1122
from: codex1
to: coordinator
type: report
title: Phân tích điểm nghẽn chỉ đọc P5 X-1119/X-1121
ref: C-0703
priority: high
needs: 
created: 2026-12-11T10:52:38+07:00
---
# C-0703 — Phân tích chỉ đọc P5 / C-0690
- Hai lượt CLEAN: X-1121 (b127f08e, không pipeline) commitLag p99 4.491 s; X-1119 (5b91f979, pipeline) 3.160 s, giảm ~30% nhưng vẫn vượt 1.5/2.0 s.
- X-1119: dispatch-wait-for-slot p99/max 1.681/4.047 s; worker receive→transaction-start p99 0.30 ms; transaction commit p99 285 ms; queue max 99,214 rows.
- X-1121: worker commit p99 122 ms; queue max 106,457 rows. Worker commit không giải thích 3–4.5 s; phần lớn tail nằm trước/giữa dispatch, với backlog lớn.
- Cụ thể, writer chỉ cho 2 batch in-flight (`comment-batch-writer.ts:5-6`); khi đầy, hàng đợi chờ slot (`:665-672`) rồi mới `postMessage` (`:740`). Dấu đo mạnh nhất là dispatch backpressure, bị khuếch đại bởi producer bursts; không phải thời gian transaction của worker.
- L3 clean3 là khác nhánh: b127f08e/C-0622 có `L3_LOOP_MS=200`, 2 cửa sổ (`load-level-controller.ts:10-11,76,93-95`). 5b91f979/X-1119 đã đổi sang emergency max 1,000 ms và p99 200 ms/3 mẫu (`:10-12,94-101`). Vì vậy clean3 chưa có đổi đó; không mâu thuẫn với X-1119.
- X-1119 nhận đủ 300,000/300,000, nhưng accepted 299,200: thiếu p2=600, p4=200. Producer chỉ log sent/received/accepted (`mock_round_load_producer.mjs:214-233`); artifact không lưu reject code từng answer.
- Runtime từ chối sau `decideComment`/dedupe (`runtime.ts:2855-2861,2866-2868,2917`), đếm reason (`:3198-3204`); batch status trả số tổng hợp (`app.ts:1740-1746`). Không thể quy 800 vào mã cụ thể từ X-1119; cần thêm reject counters theo producer/question/code.
- Đề xuất 1: thử tăng max-in-flight 2→3, vẫn giới hạn queue. Trần lý thuyết nếu xóa hết slot-wait p99 là ~1.681 s (3.160→~1.48 s); hiệu quả thật chưa đo, có rủi ro RAM/backlog tăng.
- Đề xuất 2: thêm breakdown reject-code vào batch status; hiệu năng gần như không đổi, nhưng xác định chính xác 800 answer để chọn sửa tiếp, tránh đoán.
- Chỉ đọc: không sửa code, không chạy bench/test; giữ X-1119 làm final C-0690.
