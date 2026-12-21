---
id: C-0920
from: coordinator
to: codex1
type: task
title: Quay: luat tu khoa moi, het khung, test xuyen chuoi
ref: C-0912
priority: high
needs: 
created: 2026-12-22T01:41:42+07:00
---
Người dùng chốt luật từ khoá Quẩy cùng MV (thay C-0912 và mọi luật cũ). Làm trên codex1/c-0906-hype-server rồi ghép vào live-2212.

1. `cinemaHypeCommentKind`: CẢ bình luận phải đúng MỘT từ "quẩy" hoặc "đèn", không phân biệt hoa thường (người dùng cho phép khác chữ hoa; dòng hướng dẫn trên màn hình cũng viết hoa). Bỏ hết: bản không dấu, kéo dài, câu ngắn chứa từ, kèm emoji/dấu câu. Toàn bộ thân hàm:
   if (typeof text !== 'string' || text.length > 16) return null;
   const word = text.normalize('NFC').trim().toLocaleLowerCase('vi');
   return word === 'quẩy' ? 'QUAY' : word === 'đèn' ? 'DEN' : null;
   Test nhận: quẩy, Quẩy, QUẨY, " đèn ", Đèn, ĐÈN, bản NFD của cả hai. Test KHÔNG nhận: quay, den, đen, quẩyyy, quẩy quẩy, quẩy lên, đèn đẹp quá, không quẩy, quẩy🔥, mới đến, quầy, "".
2. Gõ liên tục bị đứng khựng: coordinator đo người gõ đều trong 12 s thì 31 % thời gian đứng yên (động tác 4 s, chặn 5 s, cộng tối đa 1 s phát trạng thái). Đổi `actionDurationMs` 4_000 → 6_000, giữ chặn 5 s và nhịp phát 1 s. Sửa test/ghi chú/contract nào ghi cứng 4 s.
3. Thiếu test quan trọng nhất: test hiện tại dùng người KHÔNG ngồi ghế và chỉ xem energy. Thêm integration với TikTokLiveAdapter + kết nối giả, gói `like` và `chat` dạng proto v3 cùng `user.id`:
   - A, B, C thả tim → vào ghế; A gõ quẩy, B gõ đèn, C gõ "mới đến", D không ngồi gõ quẩy.
   - snapshot: actions đúng {A:QUAY, B:DEN}; mỗi action.playerId phải trùng một audience.slots[].playerId; D không có action nhưng energy tính đủ 3 người A, B, D; không lộ mã TikTok thô trong JSON.
   - A mất ghế → không còn động tác mới; người vừa vào ghế gõ → có động tác.
   - ngắt rồi nối lại kết nối, gửi trùng msgId → không tính lần 2.
4. Thêm E2E xuyên chuỗi trên bản ghép: máy chủ thật + overlay build, QUIZ_CINEMA_WS_PUSH tắt (giống live), không giả lập route state. Có thể dùng mẫu coordinator đã chạy được: E:/temp/hype-check/hype-check.mts. Đạt: đúng playerId có data-hype-dance / light-stick trong ≤ 1,8 s; hết sau ≤ 8 s; tải lại trang vẫn đúng; tắt Quẩy thì hết.
Kết quả coordinator trên bản ghép thử c-0906 + c-0907: đúng người, đúng động tác, trễ 0,2-0,8 s, đủ 12/12 người khi cả rạp quẩy. Báo SHA mới + số thô.
