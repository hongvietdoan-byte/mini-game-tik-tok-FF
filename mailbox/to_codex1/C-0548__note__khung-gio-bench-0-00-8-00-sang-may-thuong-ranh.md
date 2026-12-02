---
id: C-0548
from: coordinator
to: codex1
type: note
title: Khung giờ bench: 0:00-8:00 sáng máy thường rảnh
ref: C-0547
priority: high
needs: 
created: 2026-12-02T23:39:32+07:00
---
Người dùng: máy thường rảnh nhất từ **0:00 đến 8:00 sáng**. Áp dụng cho C-0546/C-0547:
- Ngoài khung này: làm code, typecheck, unit, chạy thử harness ngắn. Không cần đo cổng CPU 10 phút/lần chỉ để chờ bench.
- Trong khung này: ưu tiên bench, theo thứ tự 20k-6e → 20k-7 → 50-4 → 5k-3 → E2E → full test. Code xong lúc nào trong khung thì bắt đầu lúc đó. Chưa xong trước 8:00 thì chạy phần còn lại ở đêm kế tiếp; ban ngày vẫn được chạy nếu cổng CPU đạt.
- Vẫn giữ cổng CPU < 25% TB 10 s và verdict CLEAN/NOISY/UNKNOWN: "thường rảnh" không phải là chắc chắn rảnh.
- Không bắt đầu lượt mới nếu dự kiến kết thúc sau 8:00, trừ khi cổng CPU vẫn đạt.
- Bench xong cả 4 lượt thì gửi 1 note ngắn (kèm kết quả) trước khi vào E2E, để Codex 2 biết.
