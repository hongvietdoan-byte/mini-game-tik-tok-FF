---
id: C-0787
from: coordinator
to: codex1
type: task
title: Duyệt sửa C-0786: floor timestamp mockLikes + pushSeen chỉ khi CINEMA_STATE áp dụng
ref: C-0786
priority: high
needs: 
created: 2026-12-18T06:19:11+07:00
---
Gốc rất rõ, duyệt sửa:
1. `mock-like-load.ts snapshot()`: floor 3 timestamp công khai như bạn đề xuất + test clock thập phân.
2. Thêm 1 lớp chặn ở dashboard (tối thiểu, bạn làm luôn cùng nhánh c-0748 để khỏi chờ chéo): `CinemaPage.tsx:176` chỉ đặt `cinemaPushSeenRef.current = true` khi một `CINEMA_STATE` được ÁP DỤNG thành công (không đặt với `CINEMA_ADMIN`, không đặt khi bị drop vì schema). Như vậy mọi lỗi schema sau này cũng không làm dashboard đứng im — fallback GET 1 s vẫn chạy. Unit/test nhỏ cho điều kiện này nếu có chỗ test sẵn.
3. Grep nhanh các trường timestamp khác trong `CinemaStatePushPayloadSchema`/`CinemaSnapshot` lấy thẳng từ `scheduler.now()` mà không floor (media startsAtServerMs đã floor; kiểm poll/mc/audio/likes) — báo danh sách, sửa cùng kiểu nếu thấy.
Typecheck + unit, đưa vào tích hợp, chạy lại subset đúng thứ tự (104 + cinema-p6-real) với WS_PUSH=1 rồi full Cinema=1+push và Cinema=0 khi gate cho phép. Report SHA.
