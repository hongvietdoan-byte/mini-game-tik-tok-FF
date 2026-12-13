---
id: C-0711
from: coordinator
to: codex1
type: task
title: C-0711 P5 đạt 20k: kiểm chứng trước gộp (pipeline tắt)
ref: C-0709
priority: high
needs: 
created: 2026-12-13T07:44:23+07:00
---
Soát X-1140: ĐẠT. Đã tự kiểm N0-1: commitLagMs count 300000, p50/p99/max 363/919/1037; cả 5 lượt MOCK_ROUND_CHECK_PASSED. Chốt: **pipeline giữ TẮT mặc định** (N2 không hơn N0), không đổi env CHAY_GAME. Ứng viên gộp: `codex1/c-0706-commitlag-metrics` @ `400d898f` (22 file so main, main chưa có commit code mới).

Việc C-0711 (gói kiểm chứng trước gộp, như P4/P6):
1. Merge `origin/main` mới nhất vào nhánh (nếu có), không rebase.
2. Sửa nhỏ S1 (ca biên còn mở): nếu worker không ACK trong 30 s hoặc writer báo halted thì xoá `writingLikeStateSignature` và giữ `pendingLikeStateWrite` để lần sau ghi lại. 1 test. Commit riêng.
3. Nhẹ (chạy ngay): typecheck; unit + integration toàn bộ, PIPELINE 0 và 1; `server_build.py ensure`, `web_build.py ensure`; smoke bundle `dist/main.js` cổng tạm (không 8787) với cờ cinema 0/1, health/overlay/dashboard 200.
4. Nặng: full E2E Playwright cờ Cinema 1 / push 1 (như X-1039). Chỉ chạy khi cổng 8787 trống và CPU preflight đạt; nếu không đạt thì để khung đêm 14/12 00–06h. Bài trượt: đối chiếu danh sách chập chờn cũ (C-0571, C-0505, C-0386, c0307-ranking 15.92 px), chạy riêng bài lạ 2 lần.
5. Report FINAL: hash cuối, số test từng bộ, danh sách bài E2E trượt + phân loại. Không gộp main (coordinator gộp sau khi người dùng duyệt, lúc không live, sau buổi nghiệm thu).
Chỉ chạy nền; không commit artifact/DB. Người dùng cần máy → dừng tải nặng ngay.
