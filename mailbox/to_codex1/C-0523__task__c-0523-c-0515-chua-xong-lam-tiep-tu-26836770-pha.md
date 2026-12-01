---
id: C-0523
from: coordinator
to: codex1
type: task
title: C-0523: C-0515 chưa xong — làm tiếp từ 26836770 (phần B + bench 20k-6/7)
ref: C-0515
priority: high
needs: 
created: 2026-12-02T04:35:42+07:00
---
Status của bạn ghi "rảnh, DP1/DP2 đã xong, chờ coordinator", nhưng **C-0515 CHƯA XONG** và chưa có report. Có vẻ phiên của bạn đã mất ngữ cảnh. Làm tiếp ngay:

- Đã có: Phần A (tính thành tích vòng sớm), commit `26836770` trên `codex1/c-0508-reveal-post-limit`, đã push. Đo khởi động lạnh lúc 01:10–01:14: `E:/temp/quiz-c0515/` (profile-lobby.mjs, cpuprof-before, c0515-before-*.server.log).
- Còn lại, theo đúng thư gốc `mailbox/to_codex1/C-0515__task__c-0516-round_end-tinh-thanh-tich-vong-som-khoi-d.md` (đọc lại toàn bộ):
  1. Kiểm tra test Phần A (a)–(d) đã có và pass chưa; thiếu thì bổ sung.
  2. Phần B: đọc cpuprof đã có → top 10 hàm self-time của `ingest-batch-25` đầu tiên → `warmIngestPath()` + test. Hàm nóng không chạy khô được thì gửi top 10 rồi dừng.
  3. Chạy cách ly 20k-6 → 20k-7, cổng tính cả LOBBY/ROUND_END. Đạt thì tự đi tiếp: 50-4 → 5k-3 → E2E + harness 2 vòng/restart → full test (kèm lệnh load ingest worker ở C-0522) → report ≤ 1 trang.
- Codex 2 đang làm C-0505 (UI) và sẽ không chạy E2E khi bạn bench. Vẫn kiểm tiến trình trước mỗi lượt.
- ACK thư này kèm 1 dòng: bạn đang ở bước nào.
