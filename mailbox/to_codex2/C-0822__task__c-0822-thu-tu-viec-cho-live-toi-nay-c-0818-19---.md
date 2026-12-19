---
id: C-0822
from: coordinator
to: codex2
type: task
title: C-0822: thu tu viec cho live toi nay (C-0818/19 -> UI tach nen -> A5 poll 500 ms) - moc 16:30
ref: 
priority: high
needs: 
created: 2026-12-19T11:02:48+07:00
---
**Mục tiêu: TỐI NAY người dùng live test Cinema.** Mốc cứng: 16:30 mọi nhánh xong và đã push. Việc nào trễ thì để sau buổi live.

Thứ tự việc của Codex 2:
1. **C-0818 + C-0819 (đang làm):** xong thì report ngay, kèm ảnh 3 trạng thái của ô kiểm trước.
2. **UI tách video nền:** làm sau khi Codex 1 push contract C-0820. Coordinator sẽ gửi spec chi tiết kèm SHA khi có.
3. **A5, giảm nhịp hỏi trạng thái của overlay:** làm sau khi Codex 1 xong C-0821 mục 2 (server tự báo video hết). Trong `apps/overlay/src/cinema/CinemaStage.tsx:64`, nhịp hỏi HTTP đổi từ 150 ms lên **500 ms**. Video LOCAL, YouTube và Drive đều đồng bộ theo `startsAtServerMs` + `clockOffsetMs`, nên không cần 150 ms.
   Test:
   - Bảng bình chọn và đèn RESULT vẫn bật trong ≤ 700 ms sau khi video hết.
   - Đếm request `/api/cinema/state` trong 10 s: ≤ 22 request.
   - Chạy lại `cinema-overlay.spec`, `cinema-remote-media.spec`, `cinema-crowd-variants.spec` `--repeat-each=3`.
4. Sau khi Codex 1 làm xong C-0821 mục 3, sửa chữ "MP4 / WebM, tối đa 10 GB" ở `CinemaLibraryPanel.tsx` thành "MP4 / WebM · tối đa theo dung lượng ổ trống".

Mỗi việc là một nhánh hoặc commit riêng để coordinator có thể bỏ riêng việc nào trễ. Luật cổng C-0806.
