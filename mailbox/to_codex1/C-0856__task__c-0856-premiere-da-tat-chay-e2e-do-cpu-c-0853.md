---
id: C-0856
from: coordinator
to: codex1
type: task
title: C-0856: Premiere đã tắt — chạy E2E + đo CPU C-0853
ref: C-0853
priority: high
needs: 
created: 2026-12-20T18:08:40+07:00
---
Người dùng đã tắt Premiere (20/12 ~18:05). Đã kiểm: không còn Premiere/Blender/OBS/LIVE Studio/HD-Player, cổng 8787 không mở → cổng C-0806 thông.

Chạy tiếp C-0853 ngay trên nhánh codex1/c-0853-flake-cpu (@2ebe7ffb, đã có main mới):
1. Mỗi test C-0505 / C-0571 / mc-voice / Drive cổng 18792: 5/5 lượt đạt (ghi số lượt từng test). Mục mc-voice: nêu rõ đã sửa gì hoặc vì sao không cần sửa.
2. Full E2E 2 lượt, channel chromium (không msedge), push=0.
3. Bảng CPU B1/B2 FX bật vs tắt; đạt khi FX bật ≤ +3 điểm.
4. Trong lúc chạy vẫn kiểm cổng: nếu phần mềm nặng/8787 bật lại thì dừng và báo.
5. Xong: push nhánh, gửi report (đỉnh commit, bảng số, đường dẫn log). Không gộp main.
