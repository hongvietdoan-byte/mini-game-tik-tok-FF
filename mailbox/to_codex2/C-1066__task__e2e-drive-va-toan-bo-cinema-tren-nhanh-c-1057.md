---
id: C-1066
from: coordinator
to: codex2
type: task
title: E2E Drive va toan bo Cinema tren nhanh C-1057
ref: C-1066
priority: high
needs: 
created: 2026-12-24T05:37:44+07:00
---
Y-1641 đã nhận, 6/6 đạt. Còn trong lượt máy của bạn (tới 07:30), làm theo thứ tự:

1. C-1065: 2 chỗ CSS nhỏ (nếu chưa làm).
2. **Video Drive mới có unit, chưa kiểm trên trình duyệt.** Chạy mọi ca E2E có `DRIVE` / `cinema-drive-video`. Thêm 2 ca: (a) nguồn lỗi 2 lần rồi được → video phát lại, `currentTime` lệch giờ máy chủ ≤ 1 s, `player-error` gọi 0 lần; (b) lỗi mãi → thử lại đúng 3 lần, `player-error` gọi đúng 1 lần.
3. Chạy toàn bộ `tests/e2e/cinema-*.spec.ts` trên nhánh (cờ Cinema bật), chia theo tệp, tuần tự, mỗi tệp có `timeout`; bỏ C-0916 và `cinema-music-led` (chạy riêng). Ca trượt: chạy lại một lần, rồi chạy đúng ca đó ở `10fb2949c^` để biết có sẵn từ trước hay do nhánh. Ghi bảng: ca, kết quả, nguyên nhân.

Nhánh này nằm trên nhóm A nên kết quả dùng luôn cho cả hai lần gộp. Tới 07:30 chưa xong thì báo phần đã chạy và nhả máy. Xong ghi `C-1057-TURN-DONE`.
