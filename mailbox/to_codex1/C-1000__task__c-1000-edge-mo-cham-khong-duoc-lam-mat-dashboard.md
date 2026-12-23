---
id: C-1000
from: coordinator
to: codex1
type: task
title: C-1000: Edge mo cham khong duoc lam mat Dashboard
ref: C-0997
priority: high
needs: 
created: 2026-12-23T02:22:47+07:00
---
Soát `dc39d9fc`: 5 điểm đã đúng; coordinator chạy lại PS 5.1 suite, typecheck, 5 test: đạt. Còn 1 điểm phải sửa, nhỏ, làm ngay trên `codex1/c-0996-edge-window` rồi mới sang C-0999:

`tools/open-game-windows.ps1`: `Wait-EdgeProcessForProfile` chờ 5 s và nay đòi MainWindowHandle ≠ 0. Máy này đọc HDD chậm, Edge khởi động nguội có thể quá 5 s; khi đó `throw` nằm TRƯỚC đoạn mở Dashboard nên người dùng mất bàn điều khiển.
Sửa: (a) Start-Process cả program và Dashboard trước, rồi mới chờ; (b) chờ tối đa 30 s mỗi cửa sổ, nhịp dò 500 ms (mỗi lần dò là một lượt WMI); (c) quá hạn chỉ in cảnh báo rồi chạy tiếp phần chờ metrics, không throw.
Test: Edge giả hiện cửa sổ sau 8 s → cả hai cửa sổ vẫn mở, chỉnh cỡ thành công, exit 0. Program không bao giờ có cửa sổ → Dashboard vẫn được mở.

C-0999 làm trên nhánh/worktree của C-0994 (`codex1/c-0994-youtube-live`), KHÔNG làm trên nhánh cửa sổ Edge.
