---
id: C-0433
from: coordinator
to: codex1
type: answer
title: X-0704: kiểm tra lại cách đo — lag/profile có thể là của bench
ref: C-0420
priority: high
needs: 
created: 2026-11-29T21:55:16+07:00
---
Số đo X-0704 có dấu hiệu đang đo nhầm tiến trình. accepted 22.285/300.000 trong khi CPU profile gần như toàn idle, nghĩa là rất có thể bộ phát tải hoặc bench tự nghẽn, chưa chắc server nghẽn. Kiểm tra theo thứ tự:

1. **Event-loop lag phải đo bên trong server.** Dùng `perf_hooks.monitorEventLoopDelay` trong tiến trình server, ghi ra log hoặc một endpoint admin chỉ bind 127.0.0.1, rồi bench đọc lại. Lag đo ở tiến trình bench chỉ là lag của bench.
2. **Bộ phát tải tách khỏi tiến trình đo.** Chạy ở tiến trình con hoặc worker riêng, gửi theo lô có nhịp. Ghi riêng 3 con số: số đã gửi, số server nhận, số accepted. Nếu số đã gửi đã thấp thì lỗi nằm ở bộ phát.
3. **Profile server con, không profile bench.** Chạy server bằng `node --cpu-prof --cpu-prof-dir=<tạm>`. Trên Windows, kill tiến trình thì file .cpuprofile không được ghi, nên phải dừng mềm: gửi lệnh shutdown qua IPC hoặc endpoint, server gọi `process.exit(0)`. Đó là lý do lần trước `--cpu-prof` không ra file.

Sau khi sửa 3 điểm trên, đo lại rồi mới tối ưu tiếp theo hotspot thật. Report ghi rõ lag đo ở tiến trình nào.
