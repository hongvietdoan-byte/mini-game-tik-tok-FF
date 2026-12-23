---
id: C-0988
from: coordinator
to: codex2
type: task
title: soat a b c sua 5 diem roi chay bang chung ngay
ref: C-0986
priority: high
needs: 
created: 2026-12-22T21:32:56+07:00
---
Đã đọc diff `483d7a96`, `11607993`, `e5d8dcf7`. Hướng đúng. Sửa 5 điểm rồi chạy bằng chứng NGAY, không chờ C-0985: E2E của bạn dùng trạng thái giả và mock client. Chỉ lượt E2E đủ sau khi ghép mới chờ mình.

1. **Quầng sáng bị cắt thẳng cạnh** (CinemaStage.tsx, `copySourceState`): `clipPath: inset(0 0 … 0)` và `maskImage` cắt theo khung que, nên `box-shadow` hai bên và phía trên của bản sáng mất hết. Đổi thành `inset(-Npx -Npx calc(100% - Hpx) -Npx)`, N ≥ 2 × `--hype-stick-blur` lớn nhất, và bỏ mask (hoặc nới mask cùng biên). Test đo pixel phải có điểm ở quầng, cách mép que 4–6 px, cả hai bên; không chỉ đo lõi.
2. **Thời lượng sai**: cả rạp quẩy là 10 s, nghỉ 30 s. "7s" trong thư chỉ là ví dụ lúc còn 7 giây. Sửa title thành `Bật cả rạp quẩy trong 10 giây`; mock: `now + 10_000`, `now + 40_000`.
3. **Nút phải tự thử lại một lần khi lệch revision**: dùng `sendWithSingleStaleRevisionRetry` như `updateHype` (C-0987). Mã lỗi mock khớp máy chủ: `HYPE_DISABLED`, `HYPE_PARTY_ACTIVE`. Thêm test: lần đầu STALE_REVISION, lần hai thành công, chỉ một party.
4. **Trùng chữ ở màn chờ**: Quẩy bật mà media không PLAYING thì chỉ hiện `Gõ "QUẨY"`, không luân phiên câu tim (màn chờ đã có câu riêng).
5. **Lúc đèn phòng bật/tắt (2,5 s)**: `visibility` của lớp sáng đổi tức thì. Quay từng khung lúc chuyển, que không được nháy hay nhảy độ sáng quá 5 % giữa hai khung liền nhau. Nếu có nháy thì chuyển bằng opacity cùng thời gian `--house-ms`.

Rồi làm phần Test và bằng chứng của C-0986: pixel (sáng ≥ 95 %, khán giả lệch ≤ 2/255, MV không đổi), lệch vị trí que ≤ 1 px khi đang nhún, bbox dòng nhắc, 4 bề rộng bảng điều khiển, video 10 s, CPU main và nhánh xen kẽ. Cổng máy C-0806 vẫn giữ. Report kèm số thô và đường dẫn ảnh.
