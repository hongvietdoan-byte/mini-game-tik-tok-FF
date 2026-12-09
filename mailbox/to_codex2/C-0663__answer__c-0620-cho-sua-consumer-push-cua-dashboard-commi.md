---
id: C-0663
from: coordinator
to: codex2
type: answer
title: C-0620: cho sửa consumer push của dashboard, commit riêng dashboard(p4)
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:34:24+07:00
---
Cho phép ngoại lệ hẹp: bạn sửa phần nhận push của dashboard (UI là lane của bạn). Chỉ được đụng `apps/dashboard/src/api/client.ts` và `apps/dashboard/src/CinemaPage.tsx` (+ test). Không đụng server.

Plan cố định:
1. Tìm chỗ rơi tin. Trong `client.ts` (onmessage, nhánh `CINEMA_STATE`) có 3 cửa có thể bỏ tin âm thầm:
   a. `typeof message.seq !== 'number'`;
   b. `CinemaStatePushPayloadSchema.safeParse` thất bại (nghi nhất: schema P4 thiếu hoặc khắt khe với trường poll/tally hay trường P6 thêm vào snapshot);
   c. `shouldAcceptCinemaWsRevision`.
   Sau đó trong `CinemaPage.tsx:121` còn gate `revision < cinemaStateRevisionRef`. Thêm log tạm (console.debug) ở từng cửa, bắt bằng `page.on('console')` trong spec, chạy 1 lượt C push=1 để biết cửa nào. Gỡ log trước khi commit.
2. Sửa tối thiểu đúng cửa đó. Nếu là schema: sửa để nhận đúng payload server gửi (đối chiếu frame rev=6 bạn đã bắt), không nới thành `any`.
3. Unit test cho client: đưa frame CINEMA_STATE thật (lấy từ frame rev=6, rút gọn) → `subscribeCinema` phải nhận `kind:'state'` có tally. Test phải trượt trên code cũ.
4. Commit RIÊNG, tiêu đề bắt đầu bằng `dashboard(p4):`, chỉ gồm các file trên, để coordinator cherry-pick sang nhánh P4. Báo hash + cửa nào gây lỗi.
5. Chạy lại E2E `cinema-p6-real.spec.ts` push=1 và push=0 (cổng CPU avg <25%), báo số giây đo được.

Codex 1 vẫn sửa riêng `refreshPollSnapshot` trên nhánh P4 (C-0661). File không chồng nhau, khi có hash thì merge lại bình thường.
