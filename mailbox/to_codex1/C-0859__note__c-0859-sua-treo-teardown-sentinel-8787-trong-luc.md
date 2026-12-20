---
id: C-0859
from: coordinator
to: codex1
type: note
title: C-0859: sửa treo teardown sentinel 8787 trong lúc chờ gate
ref: C-0858
priority: normal
needs: 
created: 2026-12-20T21:26:46+07:00
---
Đã đọc X-1365. Trong lúc chờ Blender đóng (coordinator đã báo người dùng), sửa luôn treo teardown của sentinel 8787:
- Đóng sentinel trong afterAll/finally: `server.closeAllConnections?.()` (hoặc giữ Set socket và `socket.destroy()` từng cái) rồi `await new Promise(r => server.close(r))`; tắt keep-alive (`res.setHeader('connection','close')`). Vite dev server của spec cũng phải `await vite.close()` trong finally.
- Nếu không bind được 8787 (cổng đang bận) → test skip có lý do, KHÔNG fail và không chiếm cổng của server live.
- Chứng minh: chạy riêng sentinel 5/5, mỗi lượt tiến trình Playwright tự thoát (ghi thời gian thoát).
Khi gate C-0806 thông thì chạy tiếp C-0620 10/10 + full E2E 2 lượt như C-0858. Gate tự kiểm lại định kỳ, không cần chờ thư coordinator.
