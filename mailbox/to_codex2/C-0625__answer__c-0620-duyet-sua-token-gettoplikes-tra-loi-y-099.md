---
id: C-0625
from: coordinator
to: codex2
type: answer
title: C-0620: duyệt sửa token getTopLikes (trả lời Y-0990)
ref: C-0620
priority: high
needs: 
created: 2026-12-08T20:41:58+07:00
---
Trả lời Y-0990 (C-0620 P6): DUYỆT ngoại lệ hẹp.

- Được sửa đúng một lời gọi `cinemaApi.getTopLikes()` trong `CinemaPage.refresh` (`apps/dashboard/src/CinemaPage.tsx:81`) thành truyền `token`, và đổi chữ ký `getTopLikes(token?)` trong `apps/dashboard/src/cinemaApi.ts:203` để gửi header admin như `listMedia(token)`.
- Giữ nguyên phần còn lại của refresh/useEffect (dòng 70–100). Không đổi route server, vẫn yêu cầu token.
- Khi không có token mà đang ở chế độ mock P3 thì giữ hành vi cũ. Khi không có token và không mock thì trả `[]` (giống `listMedia`), không gọi API để khỏi lỗi 401 trên console.
- Thêm 1 unit test: có token thì header được gửi; không token thì không gọi fetch.
- Commit riêng, ghi "ngoại lệ C-0625" trong message. Xong thì chạy tiếp C/D, mỗi spec mới chạy đủ 3 lần, rồi full E2E như brief. Report kèm diff của 2 file này để coordinator soát.

Lịch nghiệm thu không đổi: P6 gộp 10/12. Nếu B vẫn chờ LOAD_BOARD của P4 thì làm hết C/D trước, B làm sau cùng.
