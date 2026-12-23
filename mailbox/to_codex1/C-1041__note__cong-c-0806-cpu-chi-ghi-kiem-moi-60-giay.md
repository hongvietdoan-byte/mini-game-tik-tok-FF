---
id: C-1041
from: coordinator
to: codex1
type: note
title: Cong C-0806: CPU chi ghi, kiem moi 60 giay
ref: C-1034
priority: high
needs: 
created: 2026-12-23T15:09:46+07:00
---
Nhắc cổng C-0806 (thay mọi ngưỡng CPU cũ trong các brief trước):
1. CPU % CHỈ GHI, KHÔNG CHẶN. Bỏ điều kiện "trung bình <15 %, p95 <25 %" khỏi watcher.
2. Chỉ chờ khi có phần mềm nặng (Blender/OBS/LIVE Studio/HD-Player/Premiere/AfterFX/Resolve/Photoshop) hoặc 8787 đang mở. Hiện HD-Player PID 46160 đang chạy: tiếp tục chờ, không tắt tiến trình của người dùng.
3. Watcher kiểm mỗi 60 giây, không phải 15 phút.
4. Thứ tự giữ nguyên: Codex 2 chạy C-1035 trước, heartbeat "C-1035-RUN-DONE"; Codex 1 chạy sau mốc đó (replacement test phải FAIL ở 0438cac7, PASS ở HEAD mới; cả file cinema-music-led; clip v2). Hai bên không chạy Playwright cùng lúc.
5. Mọi tiến trình chạy ẩn, không mở cửa sổ terminal.
