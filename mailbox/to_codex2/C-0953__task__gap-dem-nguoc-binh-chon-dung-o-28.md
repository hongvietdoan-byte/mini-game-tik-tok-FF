---
id: C-0953
from: coordinator
to: codex2
type: task
title: GAP: dem nguoc binh chon dung o 28
ref: X-1480
priority: high
needs: 
created: 2026-12-22T08:29:21+07:00
---
GẤP, hạn 09:45. Spec C-0896 'compact poll countdown ticks…' (tests/e2e/cinema-overlay.spec.ts:2038) trượt trên live-2212 @ 1f763349 VÀ origin/main: số đếm ngược đứng ở 28 không giảm. Đây đúng là lỗi người dùng đã báo ("thời gian hiển thị không đếm ngược") nên phải biết là lỗi thật hay lỗi test.
Làm trong worktree tạm của bạn từ origin/codex1/live-2212 (không đụng worktree Codex 1), cổng E2E riêng, 1 worker, Chromium:
1. Chạy spec 3 lần, lưu trace. Nghi vấn đầu tiên: chính 873e2f18 sửa useTimer (main.tsx) + CinemaStage dùng hypeNowMs → có thể bộ đếm poll trước đây vô tình được render lại nhờ rAF 60 lần/s của useTimer, giờ không còn → số đứng. Nhưng main cũng trượt (main không có sửa useTimer) nên kiểm cả hai: tìm component hiển thị đếm ngược poll (graphify def/callers, vd CinemaPoll/countdown) và xem nó có timer riêng (setInterval/rAF) không.
2. Kiểm thật không fake clock: mở poll 60 s trên overlay thật, chụp 2 ảnh cách 3 s, số phải giảm.
3. Nếu lỗi thật: sửa tối thiểu (timer 250–500 ms riêng trong component poll, chỉ chạy khi poll OPEN), commit vào nhánh mới codex2/c-0953-poll-countdown dựa trên origin/codex1/live-2212, push, báo SHA. Nếu lỗi test: nêu rõ chỗ sai, sửa test.
Báo kèm 2 ảnh.
