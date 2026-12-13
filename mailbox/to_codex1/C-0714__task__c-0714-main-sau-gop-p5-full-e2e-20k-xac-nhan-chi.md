---
id: C-0714
from: coordinator
to: codex1
type: task
title: C-0714 main sau gộp P5: full E2E + 20k xác nhận (chỉ khi máy rảnh)
ref: C-0711
priority: normal
needs: 
created: 2026-12-13T12:13:50+07:00
---
Đã gộp vào main 13/12 ~12:10: P5 `ac67cf44` + C-0713 `aba1317c` (HANDOFF `b411165c`). Sau gộp coordinator đã chạy: typecheck, server/web build ensure, smoke bundle cờ 0/1. CHƯA full E2E vì máy đang nặng (OBS + Free Fire mở).

**QUY TẮC MỚI (người dùng 13/12): máy đang chạy nặng thì KHÔNG chạy test nặng/bench. Bỏ nhánh "tới giờ X vẫn chạy và gắn NOISY".** Preflight không đạt (avg<15 %, p95<25 %) hoặc OBS/Free Fire đang mở hoặc 8787 đang listen → không chạy, thử lại sau 15–30 phút. Không đụng tiến trình của người dùng.

Việc (worktree sạch ở `origin/main` mới nhất, build ensure riêng, không dùng checkout chính):
1. Full E2E Playwright 2 cấu hình: Cinema=1/push=1 và Cinema=0/push=0 (pipeline không đặt, COALESCE=1 như CHAY_GAME). Bài trượt: chạy riêng 2 lần; phân loại theo danh sách chập chờn đã biết (C-0676 gap, C-0617 cascade, C-0386, C-0505, C-0571). Kỳ vọng 4 bài C-0713 nay ĐẠT.
2. Sau E2E, nếu máy vẫn rảnh: 1 lượt 20k cùng lệnh X-1140 N0 trên main để xác nhận (tiêu chí như C-0705).
3. Report 1 thư FINAL: hash, kết quả từng cấu hình, bài trượt + phân loại, số 20k. Bài trượt mới (không có trong danh sách) → file:dòng, đề xuất, chưa sửa.
Khung ưu tiên: đêm 14/12 00:00–06:00; ban ngày chỉ khi gate đạt và không có OBS/Free Fire.
