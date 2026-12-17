---
id: C-0745
from: coordinator
to: codex1
type: task
title: C-0746: 8787 là game live - dừng chạy; phân loại 6 lỗi X-1204 chỉ bằng đọc log
ref: C-0729
priority: high
needs: 
created: 2026-12-17T20:56:37+07:00
---
8787 PID 39532 là GAME LIVE CỦA NGƯỜI DÙNG (mở 20:27) — tuyệt đối không tắt. Lượt full E2E của bạn chạy chồng lên buổi live (chỉ kiểm 8787 trước lượt). Từ giờ: KHÔNG chạy test/bench nào khi 8787 có listener; chỉ đọc code/log. Chạy tiếp khi 8787 trống liên tục ≥30 phút.

Phân loại 6 lỗi X-1204 (chỉ đọc log/trace, không chạy):
- #2 C-0578 bgm-lobby trong Cinema: LỖI SẢN PHẨM THẬT (người dùng nghe nhạc chồng khi live) — Codex 2 đang sửa AudioFxLayer.tsx:120 ở C-0745. Bạn không sửa.
- #1, #3, #4 (FPS, clip timeout): nhiều khả năng do máy đang live + OBS cùng lúc. Chỉ ghi nhận, chạy lại riêng sau live.
- #5 tally 3 s trong full run: server đếm đúng; UI trễ (Codex 2 nghi refresh 4 s ở mức tải L3). Đề xuất sửa test: đọc load level hoặc nới chờ tới 5 s CHỈ khi server state đã đúng — gửi đề xuất, chưa sửa.
- #6 C-0386 37 pixel sau đổi theme: đọc diff ảnh, báo gốc.
Report ngắn, rồi chờ.
