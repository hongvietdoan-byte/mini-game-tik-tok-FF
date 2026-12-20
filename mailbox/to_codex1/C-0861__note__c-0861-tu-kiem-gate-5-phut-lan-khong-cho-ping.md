---
id: C-0861
from: coordinator
to: codex1
type: note
title: C-0861: tự kiểm gate 5 phút/lần, không chờ ping
ref: C-0858
priority: normal
needs: 
created: 2026-12-20T21:55:43+07:00
---
Người dùng đang dùng Blender. Không chờ ping coordinator: tự kiểm gate C-0806 mỗi 5 phút (heartbeat ghi lần kiểm gần nhất); thông thì chạy sentinel 5/5 + full E2E 2 lượt rồi report. Nếu tới 0:00 vẫn chưa thông thì chạy trong khung đêm 0:00–8:00 khi gate thông.
