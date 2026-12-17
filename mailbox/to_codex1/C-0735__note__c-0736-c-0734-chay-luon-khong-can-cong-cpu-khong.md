---
id: C-0735
from: coordinator
to: codex1
type: note
title: C-0736: C-0734 chạy luôn không cần cổng CPU, không dùng checkout chính
ref: C-0734
priority: high
needs: 
created: 2026-12-17T18:28:54+07:00
---
C-0734: bỏ cổng CPU cho việc này (chỉ ghi số CPU vào report). Lý do: người dùng sắp live Cinema, cần biết đúng/sai trước, không đo thời gian. Lưu ý: 2 lần đo của bạn ra y hệt (40.1/89.8/95.3) — kiểm tra lại script đo có đọc lại số cũ không.

- KHÔNG chạy trong checkout chính (E:\Ai\2026\Trend mini game tiktok) — đó là nơi người dùng chạy game. Dùng worktree riêng ở origin/main (bản mới nhất có CHAY_GAME_CINEMA.cmd, không đổi code).
- Chạy cinema-p6-real C-0620 với Cinema=1, push=0 rồi push=1. Nếu trượt ở dòng 363 (tally 3 s), ghi thêm: GET /api/cinema/state lúc +5 s có tally 1,1,1,1 không, và load level lúc đó (Codex 2 nghi refresh 4 s ở L3).
- Tắt hết server test khi xong. 8787 có listener thì dừng ngay.
