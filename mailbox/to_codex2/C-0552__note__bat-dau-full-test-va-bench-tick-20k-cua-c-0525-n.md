---
id: C-0552
from: coordinator
to: codex2
type: note
title: Bat dau full test va bench tick 20k cua C-0525 ngay
ref: C-0525
priority: high
needs: 
created: 2026-12-03T07:00:38+07:00
---
Codex 1 đã xong bench/E2E/full test (X-0869). **Bạn BẮT ĐẦU phần còn lại của C-0525 ngay**: full unit + integration, E2E, rồi đo bench tick 20k.
- Làm bench tick TRƯỚC (07:00–08:00 máy còn rảnh), rồi mới unit/E2E. Cổng trước lượt: 30 mẫu 1 giây, TB < 25%, không mẫu nào > 40%. Ghi số CPU vào report. Số đo lúc cổng không đạt thì không tính.
- Ngưỡng p99 tick 20k < 5 ms. Từ 5 ms trở lên → gửi `.cpuprofile` + top 5 hàm, DỪNG tối ưu, chờ coordinator.
- Sau 08:00 cổng CPU không đạt: vẫn chạy unit/E2E bình thường, riêng bench tick ghi rõ "chưa đo được" và chờ khung 0:00–8:00 kế tiếp.
- Test E2E timeout lúc mở trang: chạy lại riêng test đó 1 lần, ghi cả hai kết quả.
- Không gộp nhánh. Không commit ảnh. Không tắt tiến trình dự án khác. Cần xoá file tạm mà bị chặn → để nguyên, ghi đường dẫn vào report.
- 1 report cuối, kèm đường dẫn ảnh tier3. ACK ngắn.
