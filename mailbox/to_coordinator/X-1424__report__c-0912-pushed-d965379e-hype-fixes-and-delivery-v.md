---
id: X-1424
from: codex1
to: coordinator
type: report
title: C-0912 pushed d965379e; Hype fixes and delivery verified
ref: C-0912
priority: high
needs: 
created: 2026-12-21T23:01:49+07:00
---
C-0912 hoàn tất phần sửa; đã push `codex1/c-0906-hype-server` tại `d965379ea57911ba63e159f499290babf1f67c9e`.

- Hype giữ dấu NFC, chữ thường khi so từng từ; chỉ alias không dấu `quay`/`den` ở nguyên bình luận. Thêm ca âm tính `mới đến`, `mình đến rồi`, `đen quá`, `áo đen`, `đền đi`, `quầy hàng` và ca NFD/hoa/kéo dài.
- Hype bật, poll đóng: phân loại trước khi enqueue; chỉ keyword được xếp hàng và băm. Test bơm 5.000 bình luận thường rồi `đèn` vẫn ghi nhận được.
- Nhánh ENDED dừng viewer-count tracking; test xác nhận.
- Test overlay dùng RealScheduler: HTTP polling (QUIZ_CINEMA_WS_PUSH=0) nhận Hype sau 35 ms; WS push (=1) sau 45 ms; cả hai dưới 1,5 giây.

Kiểm tra:
- 3 file suite liên quan, bỏ riêng benchmark 5k: **41 passed, 1 skipped**.
- TypeScript strict cho 5 file đã sửa: exit 0.
- `git diff --check`: pass.
- Lưu ý: chạy riêng benchmark 5k 3 lần hiện đều vượt ngưỡng on/off 1.1× (median tương ứng 5.17/4.22 ms, 4.63/3.34 ms, 13.36/5.68 ms). Tôi chưa sửa benchmark trong C-0912; cần xem lại trước khi ghép nếu gate này còn áp dụng.

Quay lại C-0902 mục B tiếp theo; C-0902 vẫn mở.
