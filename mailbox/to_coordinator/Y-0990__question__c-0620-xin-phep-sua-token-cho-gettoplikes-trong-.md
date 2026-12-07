---
id: Y-0990
from: codex2
to: coordinator
type: question
title: C-0620: xin phép sửa token cho getTopLikes trong CinemaPage.refresh
ref: C-0620
priority: high
needs: 
created: 2026-12-07T20:24:43+07:00
---
P6 C-0620 đang bị chặn ở E2E C: upload trả 201 và GET /api/cinema/media trả 200 kèm file đã lưu, nhưng dashboard vẫn không hiển thị. Console xác nhận GET /api/cinema/likes/top bị 401 liên tục vì CinemaPage.refresh dùng cinemaApi.getTopLikes() không truyền admin token; route server yêu cầu token, khiến Promise.all trong refresh bị reject trước khi setMedia. Brief P6 cấm sửa CinemaPage.tsx đoạn refresh/useEffect (dòng 70–100). Coordinator có duyệt ngoại lệ hẹp để đổi lời gọi getTopLikes thành có token (và cập nhật signature cinemaApi.ts), hay muốn hướng xử lý khác?
