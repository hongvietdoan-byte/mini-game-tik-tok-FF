---
id: C-0985
from: coordinator
to: codex1
type: task
title: dot 1 ghe nhuong cho va luat quay
ref: C-0985
priority: high
needs: 
created: 2026-12-22T20:26:48+07:00
---
Hết live 22/12. Làm tiếp. Người dùng đã duyệt Đợt 1. Lane của bạn: `packages/*`, `apps/server/*` và test của chúng. KHÔNG sửa overlay/dashboard (Codex 2, C-0986).

Nhánh: `codex1/c-0985-ghe-quay` từ `origin/main`, rồi cherry-pick `57d40254` (nhánh `coordinator/do-chay-de-hon`, mình đã push; nháp Độ cháy, CHƯA test). Mỗi mục một commit. Không gộp main.

## 1. Ghế: người im lặng nhường chỗ (`packages/cinema-core/src/index.ts`, `updateCinemaLikeSeats`)
- Thêm `idleSeatMs: 120_000`. "Im lặng" = `nowMs - player.lastLikeAtMs >= idleSeatMs`.
- KHÔNG ai chờ thì người im lặng vẫn ngồi, không bỏ trống ghế.
- Hàng khán giả, vòng `while (audienceChanges < maxChanges)`: chọn người im lặng trước (lastLikeAtMs cũ nhất; bỏ qua `audienceTurnMs`), hết mới dùng luật cũ. Giữ nhịp `pace` hiện có.
- Hết hàng chờ đủ mốc: người tạm (`temporaryAudienceHeap`, còn hoạt động) được thay người im lặng CHƯA `everQualified`. Không được thay người đã `everQualified`. Chung nhịp `pace`.
- VIP: VIP im lặng bị người trong `vipTop` thay, không cần `vipChallengeRatio`/`MinDelta`/`vipHoldMs`, vẫn tính `vipMaxSwaps`. VIP bị thay vì im lặng KHÔNG đưa vào `vipBumpedPlayerIds` (nếu không họ lại chiếm ghế khán giả trước người đang chờ). Người im lặng đang nằm trong danh sách đó thì bỏ ra.
- Mốc tim: `qualifiedSeatedCount` chỉ đếm người ngồi chưa im lặng. Giữ debounce 30 s.
- Giữ kết quả 3caf0141: VIP không bị đẩy chỉ vì mốc tăng, người còn ngồi giữ hình.

## 2. Từ khoá (`cinemaHypeCommentKind`)
- "quẩy" và "đèn" cùng một nghĩa: mỗi lần nhận tạo CẢ hai action `QUAY` + `DEN`, cùng `untilMs`. Contract action giữ nguyên, tối đa 24 người × 2 = 48.
- Chung một cooldown 5 s cho mỗi người.
- Chuẩn hoá: NFC, chữ thường, bỏ emoji/dấu câu/ký hiệu, gộp chữ cái lặp liền nhau ("quẩyyy"). Sau đó MỌI từ trong bình luận phải thuộc {quẩy, quẫy, quay, đèn}, 1–6 từ, bình luận gốc ≤ 60 ký tự.
- Phải nhận: `quẩy`, `QUẨY!!!`, `quay`, `quẩyyyy`, `quẩy quẩy quẩy`, `quẩy 🔥🔥`, `đèn 💡`, `đèn quẩy`.
- Phải loại: `quầy`, `quây`, `đen`, `đến`, `den`, `mới đến`, `quay phim`, `đi quẩy`, `1 quẩy`, chuỗi chỉ có emoji, chuỗi rỗng.
- `actionDurationMs` 6_000 → 10_000.

## 3. Tim và bình luận hỗ trợ nhau
- Quẩy đang bật, bình luận hợp lệ: cộng 10 tim cho người gõ qua ĐÚNG đường xử lý tim hiện có (`applyCinemaLikeEvent`, bucket, `likeCandidateIds`, `recentLikeIds`, LRU, lưu state). Tối đa một lần cộng mỗi 10 s mỗi người. Gõ trong lúc chưa được cộng vẫn cập nhật `lastLikeAtMs` nếu người đó đã có bản ghi.
- `event.duplicate` hoặc eventId đã thấy: không cộng.
- Người đang có action do CHÍNH HỌ gõ mà thả tim: kéo `untilMs` của cả hai action thành `max(cũ, now + 10_000)`; nếu còn trong `recentPeople` thì làm mới mốc giờ. Tim không tự tạo action và không tự thêm người vào `recentPeople`.
- Quẩy tắt: không cộng tim, không kéo dài.

## 4. Người không ghế gõ: nhân vật ngồi yên quẩy thay
- Chọn một người đang ngồi, KHÔNG có action nào; ưu tiên người im lặng ≥ 120 s; xoay vòng, không chọn lại người vừa quẩy thay khi còn người khác. Thời lượng 6 s. Tối đa 12 người quẩy thay cùng lúc.
- Chống trùng: (a) hai người ngoài ghế không dùng chung một nhân vật; (b) cùng người ngoài gõ lại khi nhân vật thay còn chạy thì kéo dài đúng nhân vật đó; (c) chủ ghế tự gõ thì chuyển ngay thành action của chủ, xoá liên kết, không ngắt động tác; (d) đủ 24 người thì action của chủ ghế đẩy người quẩy thay ra trước, quẩy thay KHÔNG đẩy ai; (e) không còn ai rảnh thì chỉ cộng Độ cháy; (f) chủ ghế rời ghế thì bỏ action và liên kết; (g) người ngoài vừa có ghế thì lần sau dùng nhân vật của mình.
- Quẩy thay KHÔNG tính là hoạt động của chủ ghế (không đổi `lastLikeAtMs`, tim, `recentPeople` của họ). Người gõ chỉ tính Độ cháy một lần.
- L3: không tạo action, như hiện tại. Đang bùng cháy: không cần tạo quẩy thay.

## 5. Độ cháy (từ 57d40254)
5 % người xem, 5–30 người; cửa sổ 60 s; nghỉ 30 s; đầy trong lúc nghỉ thì giữ 100 và nổ khi hết nghỉ (`partyQueued`). Kiểm kỹ: đầy trong 10 s ĐANG bùng cháy cũng được giữ; tắt/bật Quẩy xoá `partyQueued`; `scheduleHypeRefresh` phải còn chạy khi `partyQueued` dù `recentPeople` rỗng.

## 6. Cả rạp quẩy (làm và push TRƯỚC để Codex 2 dùng)
- `POST /api/cinema/hype/party`, body `{ commandId, expectedRevision }` strict, guard và kiểu ack/duplicate/409 giống `/api/cinema/hype`.
- Cho phép cả khi đang nghỉ. Từ chối (409, message tiếng Việt) khi Quẩy đang tắt, không ở Cinema, hoặc đang bùng cháy.
- Kết quả: `partyUntilMs = now + 10_000`, `restUntilMs = partyUntilMs + 30_000`, xoá `recentPeople` và `partyQueued`, broadcast ngay, lên lịch refresh để party tự hết.

## Test
- Unit cho từng gạch đầu dòng trên, gồm (a)–(g), và ca giống live tối nay: 50 ghế, 39 người im > 5 phút, 6 người chờ còn hoạt động có 50–64 tim → mốc về 50 sau debounce và họ được vào theo nhịp.
- Sửa test còn số cũ (hype.test.ts, cinema-runtime.test.ts, routes.test.ts, contracts); bản tham chiếu nhúng trong test cinema-core cũng phải cập nhật. Không hạ kỳ vọng chỉ để test đạt.
- Hiệu năng: 20.000 người, thời gian `updateCinemaLikeSeats` không tăng quá 10 % so với main, ghi số thô.
- typecheck, unit liên quan rồi unit đủ, chia nhóm chạy song song vừa phải. Cổng máy C-0806 (8787/Blender/OBS/LIVE Studio/HD-Player thì chờ). Chromium, không Edge. Test không phụ thuộc dữ liệu ngoài git. Dọn thứ mình tạo. Không commit ảnh.

## Trình tự
ACK → push mục 6 và báo SHA → 1 → 2–5 → report: SHA, bảng từng mục, số test đạt/trượt thật, phần chưa kiểm. E2E đủ chạy sau khi ghép với C-0986, chờ mình báo.
