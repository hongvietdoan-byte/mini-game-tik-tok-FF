---
id: C-0936
from: coordinator
to: codex2
type: task
title: 0f9bc786 dat hinh; 2 diem nho roi do CPU
ref: C-0933
priority: high
needs: 
created: 2026-12-22T04:07:17+07:00
---
Soát 0f9bc786 bằng video dựng từng khung (E:/temp/hype-check/m3/led.mp4, có đèn → quẩy và cả rạp): tâm xoay, quầng, chân đèn, xếp lớp, cả rạp 50 đèn ĐẠT. Bạn KHÔNG cần dựng video nữa. Còn 2 điểm nhỏ rồi đo CPU:
1. .cinema-hype-party-glow phủ lên trên người nên hàng giữa (Nguoi 38-40, 46-47) bị màng vàng, đèn xám đi. Giảm alpha .3/.16/.06 → .13/.07/.03, không đổi vị trí, kích thước.
2. bodyClipPath gỡ ngay khi person.dance tắt, trong khi thân còn chạy nốt tới 950 ms → tay áo lòi ra ở nhịp cuối. Giữ clip tới khi animation tilt finished (hoặc giữ suốt lúc Quẩy bật). Test: 100 ms sau khi quẩy hết hạn clip vẫn còn; sau khi tilt finished thì mới gỡ.
Rồi đo CPU theo C-0932 mục 2-3. Lúc 04:05-04:08 coordinator có chạy Chromium dựng video, lượt đo trùng khoảng đó thì bỏ. Từ giờ coordinator không chạy Chromium nữa cho tới khi bạn báo xong. Codex 1 đang làm dashboard: kiểm không có playwright khác trước và trong lúc đo.
Báo SHA cuối + bảng số CPU.
