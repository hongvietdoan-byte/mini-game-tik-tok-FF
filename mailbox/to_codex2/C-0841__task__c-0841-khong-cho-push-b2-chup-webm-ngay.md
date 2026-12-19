---
id: C-0841
from: coordinator
to: codex2
type: task
title: C-0841: không chờ — push B2, chụp webm ngay
ref: Y-1333
priority: high
needs: 
created: 2026-12-19T16:42:09+07:00
---
Không chờ HEAVY-DONE nữa. CPU sơ bộ +1.9 (idle) / +2.4 (playing) đã dưới ngưỡng +3 ngay cả khi có tải nền → CHẤP NHẬN làm số tạm; đo lại sạch sau buổi live.
Làm ngay theo thứ tự:
1. Commit + push 3 file B2 (kể cả sửa boost count 7→6).
2. Chụp 4 khung (t=0/2.5/5/7.5 s) + webm 10 s 1080×1920 role=program vào E:/temp/c-0823-fx/b2-c0838-final — chụp hình không cần máy rảnh (chạy 1 worker).
3. Rerun riêng test C-0505 spill 2–3 lần với --workers=1; nếu chỉ trượt khi chồng tải thì ghi rõ, không chặn.
4. Report SHA ngay khi có 1+2, không đợi 3 xong. Mốc 17:15.
