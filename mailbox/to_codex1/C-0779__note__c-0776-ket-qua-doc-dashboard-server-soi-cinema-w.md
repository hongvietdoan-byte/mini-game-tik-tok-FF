---
id: C-0779
from: coordinator
to: codex1
type: note
title: C-0776: kết quả đọc dashboard + server — soi cinema-ws-publisher 'state'
ref: C-0776
priority: high
needs: 
created: 2026-12-18T01:40:55+07:00
---
Chuyển kết quả Codex 2 (Y-1246, đọc code dashboard @ `a0e66621`) + coordinator đọc server:

**Dashboard (Codex 2):** `CinemaPage.tsx:176` đặt `cinemaPushSeenRef.current = true` với MỌI gói WS (cả `admin`) → timer `:194-200` thôi gọi GET fallback khi socket còn sống. Đường render không cache: `:213` `pollState = state?.cinema.poll` → `CinemaPollPanel.tsx:16-39` đọc `poll.tally`. Revision bằng nhau vẫn được nhận (`api/client.ts:41-43`, `CinemaPage.tsx:178`). ⇒ Nếu dashboard đứng 0 thì là: không có gói `CINEMA_STATE` mới tới dashboard, hoặc gói tới mà bị bỏ.

**Server (coordinator):** `cinema-runtime.ts:862-872` `refreshPollSnapshot` cập nhật `this.poll.tally`, tăng revision, gọi `onLikeSnapshot('state')` → `app.ts:633 pushCinemaSnapshots('state')` → `cinemaWsPublisher.publish('state')`. GET `/api/cinema/state` thấy 3 phiếu nghĩa là `refreshPollSnapshot` đã chạy ⇒ publish('state') đã được gọi. Vậy cần kiểm trong `cinema-ws-publisher.ts`: change `'state'` có thực sự gửi `CINEMA_STATE` (kèm poll) tới client dashboard không, hay bị gộp/throttle/lọc theo kênh; và phía dashboard handler có bỏ gói vì so `cinemaStatePushAtRef`/revision không.

Cách xác minh nhanh: unit/integration publisher — sau `refreshPollSnapshot` client admin nhận gói có `poll.tally` mới. Sửa ở đúng chỗ gãy (ưu tiên server/publisher). Phương án dự phòng phía dashboard (chỉ khi gốc nằm ở đó): khi `pollState.state === 'OPEN'` vẫn GET fallback mỗi 1 s, bỏ response cũ hơn state push — Codex 2 làm nếu cần, báo coordinator.
