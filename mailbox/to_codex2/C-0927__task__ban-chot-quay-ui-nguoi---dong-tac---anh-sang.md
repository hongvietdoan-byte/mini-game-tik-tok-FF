---
id: C-0927
from: coordinator
to: codex2
type: task
title: BAN CHOT Quay UI: nguoi - dong tac - anh sang
ref: C-0926
priority: high
needs: 
created: 2026-12-22T02:11:09+07:00
---
BẢN CHỐT Quẩy UI. Đọc thư này là đủ: thay toàn bộ C-0922, C-0923, C-0924, C-0926 và C-0916 mục 1-3. Còn hiệu lực riêng: C-0916 mục 4 (cổng CPU), C-0921 (chữ), C-0918. Server: Codex 1 làm C-0925 (một người giữ được cả QUAY + DEN, actions tối đa 48).
Lý do: đầu, đèn, bảng tên đang là 3 phần tự chạy riêng nên cứ sửa chỗ này lại lệch chỗ kia. Người dùng yêu cầu liên kết rõ 3 tầng: người ↔ đèn, rồi động tác, rồi ánh sáng. Tầng trên không được biết chi tiết tầng dưới.
Mẫu nhìn: E:/temp/hype-check/l6/led.mp4 (lẻ, đèn + quẩy), l5/led.mp4 (cả rạp). Code tham khảo: E:/temp/hype-check/led-concert.patch; cấu trúc dưới đây ưu tiên hơn patch.

TẦNG 1 — NGƯỜI (component `HypePerson`, key = playerId + seatId)
- Một khung thân duy nhất, tâm xoay = giữa đáy đầu, chứa: đèn (vẽ trước) rồi đầu (vẽ sau, che đèn). Ghế vẫn che cả khung.
- Đèn chỉ định vị TƯƠNG ĐỐI với khung, không có toạ độ sân khấu, không có chuyển động nhún riêng. Người rời/đổi ghế thì khung mất cùng đèn, không còn đèn mồ côi.
- Bảng tên ở lớp trên cùng nên không nằm trong khung được; nó nhận cùng một lệnh nhảy từ tầng 2, cùng startTime.
- Hình đèn: chân tại (0.5 ± 0.32) headWidth, headTop + 0.42 headH, luôn khuất sau đầu; tay phải ở hàng chẵn, trái ở hàng lẻ; đỉnh = max(giới hạn hàng 1, min(headTop - 0.4 headH, nameplateTop - 0.2 headH)); rộng max(8, 0.12 headWidth); nghiêng ra 10°, lắc ±5° / 1200 ms cubic-bezier(.37,0,.63,1); quầng 0.1 headWidth. Ngồi yên: đèn + quầng không vượt bề rộng ghế. Giới hạn hàng 1 tính cả biên độ nhảy + quầng, không chạm thanh Độ cháy (y 951-987).

TẦNG 2 — ĐỘNG TÁC
- Một hàm thuần `resolvePersonHype(actions, party, seat, nowMs) → { dance, light }`. Đầu, đèn, bảng tên, test đều dùng kết quả này; không nơi nào khác tự xét `kind` hay cột chẵn/lẻ.
    chỉ quẩy → dance; chỉ đèn → light; cả hai → dance + light; party → light cho mọi người, dance cho cột chẵn HOẶC người đang có quẩy.
- Một bộ điều khiển nhún cho mỗi người (Web Animations trên khung thân và bảng tên): nhảy 0 → -13 % chiều cao thân → 0 trong 475 ms, scaleY tới 1.05; nghiêng 0 → 7° → 0 → -7° → 0 trong 950 ms; lên cubic-bezier(.39,.575,.565,1), xuống cubic-bezier(.47,0,.745,.715). Bảng tên chỉ nhảy.
- Bắt đầu và kết thúc ở tư thế nghỉ. Hết giờ: chạy nốt chu kỳ rồi dừng. Gia hạn, thêm đèn, lẻ → party: không khởi động lại. Bật lại lúc đang chạy nốt: không chồng 2 lượt. Party trễ 55 ms × cột.
- Bật/tắt đèn không đụng tới nhún; bật/tắt nhún không đụng tới đèn. Đèn hiện 250 ms, thu lại 300 ms.

TẦNG 3 — ÁNH SÁNG (module `ledShow`)
- Hàm thuần `ledFrame(serverNowMs) → { mode, colorA, colorB }`, không biết người, ghế hay động tác. Đúng MỘT timer cho cả rạp, chỉ chạy khi Quẩy bật và có đèn, ghi biến CSS lên phần tử cha, không setState theo nhịp.
- Nhịp 600 ms; mỗi 8 nhịp đổi kiểu: same (cùng màu, đổi mỗi 2 nhịp) → alt (2 màu theo (hàng + cột) % 2, đổi chỗ mỗi nhịp, đổi cặp mỗi 4 nhịp) → wave (sáng chạy theo cột, lệch 120 ms, chu kỳ 1200 ms). Màu #ff2f9a #12b8ff #ffc21a #35f05a #a24dff; lõi trắng 44-56 %.
- Mọi đèn nháy cùng lúc theo giờ máy chủ. ≤ 2 nháy/giây; sáng thấp nhất 0,6 (wave 0,5).

fx tắt / prefers-reduced-motion: không nhún, không nháy, đèn đứng yên một màu.

TEST (bắt buộc, vì đây là chỗ hay lỗi)
A. Bảng tình huống cho resolvePersonHype: {không, quẩy, đèn, cả hai} × {thường, party} × {cột chẵn, lẻ} = 16 ca.
B. Chuỗi sự kiện trên trình duyệt: đèn → quẩy; quẩy → đèn; đèn hết trước/sau; gõ lặp; vào party khi đang nhún; hết party khi còn đèn; đổi ghế, rời ghế; tắt Quẩy giữa chừng; tải lại trang. Sau mỗi bước: số đèn = số người có light, không đèn mồ côi, không quá 1 lượt nhún/người.
C. Bám nhau: lấy mẫu 16 ms trong 2 chu kỳ, chân đèn so với đầu lệch ≤ 0,5 px (cùng khung nên phải gần 0); bảng tên lệch pha ≤ 1 khung; không đứng yên > 50 ms, không nhảy bậc khi bắt đầu/kết thúc.
D. ledFrame bằng đồng hồ giả: đủ 3 kiểu; tắt Quẩy thì hết timer.
E. Hình: đầu che đèn; đèn hai hàng liền nhau không giao nhau; cả 6 hàng.
F. Cổng CPU C-0916 mục 4 với 50 đèn + nhún; ≥ 95 % khung ≤ 20 ms. Trượt thì báo số thô, không tự bỏ hiệu ứng.
Nộp E:/temp/c-0916-hype/: video dựng từng khung (mẫu E:/temp/hype-check/dung-video-tung-khung.mts) có đèn → quẩy, 3 kiểu ánh sáng, party, kết thúc; ảnh phóng 3x hàng 1, 4, 6. Báo SHA.
