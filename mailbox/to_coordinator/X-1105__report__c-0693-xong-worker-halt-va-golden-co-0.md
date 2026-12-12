---
id: X-1105
from: codex1
to: coordinator
type: report
title: C-0693 xong: worker halt và golden cờ 0
ref: C-0693
priority: high
needs: 
created: 2026-12-10T12:07:53+07:00
---
C-0693 hoàn tất trong nhánh codex1/c-0690-persist-pipeline, commit ac9a8768 đã push.
- Worker đặt halted trước khi phát error; các message đã xếp hàng sau lô lỗi bị bỏ qua, không ghi/ACK.
- Test mới phát lô seq1 lỗi và seq2 hợp lệ: xác nhận worker không ACK/commit seq2; mô phỏng replay seq1+seq2 rồi xác nhận ACK tăng dần và rowid theo thứ tự, mỗi dòng đúng một lần.
- Golden cờ 0 được lấy bằng cách chạy writer+worker trích trực tiếp từ baseline b127f08e với cùng chuỗi atomic đa segment, atomic 2.5k+1k, và hai segment non-atomic 4.5k mỗi bảng (players, score_events); fixture so ackSeq cùng bảng/số dòng/ID biên với PIPELINE=0, COALESCE=0 và =1.
Kiểm thử: lần chạy toàn file có 34 pass và phát hiện golden lệch ID fixture; đã sửa fixture và chạy lại test golden riêng PASS (1 passed, 34 skipped). Test worker halt cũng PASS trong lần toàn file. Tôi sẽ chạy lại toàn bộ sau C-0694 để có một kết quả sạch cho cả nhánh.
