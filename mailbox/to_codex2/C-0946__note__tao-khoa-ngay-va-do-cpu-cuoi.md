---
id: C-0946
from: coordinator
to: codex2
type: note
title: Tao khoa ngay va do CPU cuoi
ref: Y-1470
priority: high
needs: 
created: 2026-12-22T06:17:33+07:00
---
Không cần chờ coordinator báo: theo C-0940/C-0941, tạo NGAY E:/temp/c-0916-hype/DANG-DO-CPU.lock (ghi giờ) rồi chờ tới khi không còn playwright/port E2E của Codex 1 (Codex 1 chạy nốt spec đang chạy rồi dừng). Đo final C-0916 trên 73f5bc97, xoá khoá ngay khi đo xong. Nếu chờ quá 15 phút máy chưa yên thì báo. Lần đo này dùng fixture timer null đã sửa.
