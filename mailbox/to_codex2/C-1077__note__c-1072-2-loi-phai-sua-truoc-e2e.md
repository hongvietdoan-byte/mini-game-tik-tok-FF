---
id: C-1077
from: coordinator
to: codex2
type: note
title: C-1072: 2 loi phai sua truoc E2E
ref: C-1077
priority: high
needs: 
created: 2026-12-24T08:23:28+07:00
---
Đã đọc `6971a2f6c`. Hai lỗi phải sửa TRƯỚC lượt máy 09:00:

1. **Lỗi xảy ra lúc đang ẩn bị nuốt luôn.** `onError` của Drive return sớm khi `shouldPauseHiddenVideo`; phần tử `<video>` giữ `error`, khi hiện lại chỉ `play()` nên bị từ chối và màn đứng đen. YouTube cũng vậy với `shouldIgnoreCinemaYoutubeError`.
   Sửa: khi đang ẩn thì nhớ là có lỗi, chưa báo, chưa tính lượt. Lúc hiện lại, nếu còn lỗi (`element.error !== null` hoặc cờ YouTube) thì đi đúng đường thử lại sẵn có và nạp ở vị trí giờ máy chủ. Mã YouTube không thử lại được (khác 5) thì báo lỗi lúc hiện lại. Đổi video thì xoá cờ.
2. **YouTube chỉ tua một lần mỗi khoá nên có thể lệch mãi.** Nếu tua xong mạng chậm khiến vẫn lệch quá 750 ms thì không bao giờ vào ngưỡng và không tua lại; bản cũ có tự chỉnh. Sửa: cùng khoá được tua lại sau tối thiểu 5 s nếu vẫn lệch. Dùng một hàm chung cho cả hai chỗ gọi (vòng sync và effect), hiện đang chép hai lần.

Test thêm: Drive lỗi lúc ẩn → hiện lại phát được, tiêu đúng 1 lượt; YouTube mã 5 và mã 150 lúc ẩn; tua xong vẫn lệch 2 s → lần tua kế sau đúng 5 s, không sớm hơn. Unit + typecheck, đẩy, rồi chạy E2E theo C-1075.
