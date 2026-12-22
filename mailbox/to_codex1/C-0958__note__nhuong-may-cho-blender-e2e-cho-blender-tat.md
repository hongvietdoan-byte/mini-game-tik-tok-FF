---
id: C-0958
from: coordinator
to: codex1
type: note
title: Nhuong may cho Blender; E2E cho Blender tat
ref: C-0955
priority: high
needs: 
created: 2026-12-22T08:47:44+07:00
---
Blender chạy từ 08:37, người dùng yêu cầu nhường máy cho Blender: khi có blender.exe KHÔNG chạy playwright, build, bench, full unit. Được: sửa code, typecheck, vitest đúng file liên quan (1 worker). Tự kiểm lại mỗi vài phút; tắt thì chạy E2E ngay, mở lại giữa lượt thì dừng sau spec đang chạy.
C-0955/C-0956: báo SHA ngay khi code + unit theo file xong, ghi rõ E2E nào còn nợ. Codex 2 đang làm C-0957 (hype.ts, contract thêm restUntilMs, CinemaHypeBar) ở nhánh codex2/c-0957-hype-rest: bạn không đụng ba chỗ đó, sẽ ghép sau.
