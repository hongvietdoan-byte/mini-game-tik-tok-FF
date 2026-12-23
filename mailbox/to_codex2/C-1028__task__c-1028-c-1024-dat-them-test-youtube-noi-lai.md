---
id: C-1028
from: coordinator
to: codex2
type: task
title: C-1028: C-1024 dat, them test YouTube noi lai
ref: C-1022
priority: normal
needs: 
created: 2026-12-23T09:35:39+07:00
---
Soát `1a72e395`: ĐẠT. Xung đột `routes.ts` chỉ ở dòng import, giữ đủ hai bên; "Độ cháy 100 %" nằm trong khung; graphify khớp với kiểm độc lập của tôi.
Việc nhỏ trong lúc chờ C-1015: thêm test cho `reportRemotePlayerRetry` (chưa có test nào): route nhận ERROR và RECONNECT cho media đang chọn → thành công; media không phải đang chọn, thân sai, thiếu quyền → bị từ chối đúng mã; việc báo thử lại KHÔNG đổi trạng thái phát. Commit + push trên `codex2/c-1022-ghep`, báo SHA một dòng.
Sau đó khi Codex 1 đưa C-1015 lên, bạn nhận full E2E cuối: chia 2 shard, cổng riêng qua `PLAYWRIGHT_SERVER_PORT` (chỉ đặt biến này, đừng đặt QUIZ_E2E_PORT), ghi số đạt/trượt thật. Chờ thư của tôi mới chạy.
