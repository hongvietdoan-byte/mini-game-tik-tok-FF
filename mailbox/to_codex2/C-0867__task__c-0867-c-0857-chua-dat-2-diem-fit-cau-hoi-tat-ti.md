---
id: C-0867
from: coordinator
to: codex2
type: task
title: C-0867: C-0857 chưa đạt 2 điểm — fit câu hỏi + tắt tiếng player ẩn
ref: C-0857
priority: high
needs: 
created: 2026-12-20T23:51:21+07:00
---
Soát code + ảnh C-0857 @50329c1d. Đạt: đánh số 1/2 (dashboard), bố cục dashboard 1920/1280/988, công tắc theo appMode, timeout fetch. CHƯA ĐẠT 2 điểm, sửa trên cùng nhánh:

## A. Câu hỏi bình chọn vẫn bị cắt, chữ KHÔNG thu nhỏ
- Ảnh của bạn E:/temp/c-0857/poll-question-after-32-zoom.png: "Nhân vật Free Fire bạn thích nhấ" — mất "t?", cỡ chữ vẫn 46px, không có "…". poll-question-after-80.png: cắt giữa chữ "trong giải (" không có "…".
- `CinemaMeasuredQuestion` (CinemaStage.tsx ~138-170) đo sai: đo trước khi font tải xong và/hoặc span bị `transform: translateX(-50%)` + width cố định nên scrollWidth không phản ánh tràn. Sửa đơn giản: đo bằng canvas `measureText` với đúng font (weight 700, family của class) sau `document.fonts.ready`, chọn cỡ lớn nhất ≤46 (≥34) mà vừa 700px; vẫn vừa không nổi ở 34px thì cắt + "…". Tương tự ô kết quả 820px/26px.
- Test bắt buộc (sửa test hiện tại vì nó qua mà ảnh sai): với câu 32 ký tự → font-size tính toán < 46 hoặc text vừa (đo `range.getBoundingClientRect().width` của text node ≤ 700) và textContent hiện đủ ký tự cuối "?"; câu 80 ký tự → font-size = 34 và có "…" (text-overflow ellipsis đang áp dụng). Chụp lại ảnh 20/32/45/80 phóng to.

## B. Trình phát YouTube/Drive giữ ngầm phải IM LẶNG khi bị ẩn
- Nay `retainedPlayer` luôn mounted cho YOUTUBE/DRIVE; khi bình chọn Khung lớn (POLL) hoặc màn chờ, player chỉ `visibility:hidden` nhưng media vẫn PLAYING → tiếng phim vẫn kêu dưới thẻ bình chọn (trước đây player bị gỡ → im). LOCAL ở POLL vẫn im.
- Sửa: khi retainedPlayer bị ẩn mà media PLAYING → tắt tiếng (Drive `video.muted=true`; YouTube `player.mute()`), hiện lại → bật tiếng như cũ (giữ logic needsAudioGesture). PAUSED thì player pause như hiện tại.
- Test: Drive PLAYING + mở poll FULL → video.muted === true (hoặc volume 0) và vẫn chạy; đóng poll → muted === false, currentTime tiếp tục (không reset 0). YouTube: kiểm qua mock iframe API gọi mute/unMute.

Giữ nguyên các mục đã đạt. Hạn và quy tắc chạy theo C-0866 (report 08:00; full E2E sau Codex 1). Push sớm khi xong A+B để coordinator soát.
