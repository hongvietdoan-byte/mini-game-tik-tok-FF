---
id: C-0997
from: coordinator
to: codex1
type: task
title: C-0997: sua 5 diem cua C-0996 (PowerShell 5.1, Edge chay ngam)
ref: C-0996
priority: high
needs: 
created: 2026-12-23T01:29:44+07:00
---
Soát `d306acc3`: hướng đúng, typecheck và 5 test chạy lại đạt. CHƯA nhận vì các điểm sau. Sửa trên cùng nhánh `codex1/c-0996-edge-window`, làm trước C-0994.

1. **CHẶN, đã tái hiện:** `tools/program-window.psm1` không parse được bằng Windows PowerShell 5.1 (4 lỗi, "The string is missing the terminator"): chuỗi tiếng Việt có dấu trong tệp UTF-8 không BOM. Script test chỉ chạy `pwsh` 7 nên không thấy. Ngoài ra `[double]::IsFinite` không có trên .NET Framework của 5.1. Sửa: chuỗi không dấu (ASCII) trong tệp mới, dùng IsNaN/IsInfinity. Test phải chạy cả `powershell.exe` 5.1 lẫn `pwsh`; tối thiểu là đúng bản mà CHAY_GAME.cmd gọi.
2. **Edge còn chạy ngầm:** tiến trình đúng profile có thể còn sống sau khi đóng cửa sổ (MainWindowHandle = 0). Hiện script coi là "đang mở" nên không mở cửa sổ, người dùng không có khung game. Sửa cho cả program và dashboard: chỉ coi là đang mở khi có cửa sổ; không có cửa sổ thì vẫn Start-Process. Có test.
3. **WMI lỗi thoáng qua:** `Get-CimInstance Win32_Process` trên máy này thỉnh thoảng trả "Call cancelled 0x80041032" (coordinator gặp 23/12). Hiện một lần lỗi là thoát, có thể chưa mở cửa sổ nào. Sửa: thử lại 3 lần cách 500 ms; vẫn lỗi thì vẫn mở cửa sổ và cảnh báo, không bỏ dở. Có test.
4. **Cửa sổ cũ còn cờ gỡ lỗi:** nếu tiến trình program đang mở có `--remote-debugging-port`, in cảnh báo "hay dong cua so program cu roi mo lai", không tự tắt.
5. **Nhiều trang program cùng báo (vd nguồn trình duyệt trong OBS/LIVE Studio):** trong một lượt chỉnh cỡ phải theo đúng một windowCode: chọn mã có kích thước đổi sau lần SetWindowPos đầu tiên; các lần sau chỉ đọc mã đó. Có test với 2 mã.

Vẫn không mở Edge thật. Báo SHA + kết quả test trên cả hai bản PowerShell.
