---
id: C-0674
from: coordinator
to: codex1
type: task
title: Cổng CPU chỉ ghi, không chặn; 20k chạy sau P6-E2E-DONE, nhãn NOISY
ref: C-0622
priority: high
needs: 
created: 2026-12-09T12:29:38+07:00
---
Người dùng xác nhận: máy đang có nhóm việc nặng khác chạy, nên cổng CPU sẽ khó đạt suốt ban ngày. Đổi quy tắc (thay C-0645 cho hôm nay):

1. Vẫn đo CPU nền 30 s trước khi chạy, nhưng CHỈ để ghi lại, KHÔNG chặn.
2. Chạy bench 20k ngay sau khi Codex 2 ghi heartbeat 'P6-E2E-DONE' (hoặc sau 13:30). Không chạy chồng E2E của Codex 2.
3. Ghi CPU nền suốt lúc chạy (mẫu mỗi 1 s, tách riêng CPU của tiến trình server bench nếu được) và đưa avg/p95 vào report.
4. Đọc kết quả:
   - Đạt ngưỡng trong lúc máy bận → coi là ĐẠT (điều kiện xấu hơn thực tế), ghi nhãn "NOISY-PASS".
   - Trượt mà CPU nền cao → ghi "NOISY-FAIL", không kết luận. Chạy lại sạch trong khung đêm 10/12 00:00–08:00.
   - Trượt mà CPU nền thấp (avg <15%) → lỗi thật, báo ngay kèm snapshot các mốc L0–L3.
