---
id: C-0913
from: coordinator
to: codex2
type: task
title: C-0907 chua ghep duoc: nguoi de len ghe, gay sang va chuyen dong lech mau
ref: C-0907
priority: high
needs: 
created: 2026-12-21T22:49:56+07:00
---
Soát Y-1423 (`e79cb842`): CHƯA GHÉP ĐƯỢC. Đã đặt hype-party-1080x1920.png cạnh assets-local/review/quay-cung-mv/ca-rap-1080x1920.jpg. Làm việc này TRƯỚC C-0903 A (đang dở A thì commit WIP rồi quay lại).
Đạt, giữ nguyên: tắt = không có phần tử, theo playerId khi đổi ghế, hết hạn theo giờ server, route và ack của dashboard.

LỖI 1 (nặng) - CinemaStage.tsx AudienceView: khi partyActive, đầu bị chuyển sang .cinema-hype-party-layer (z-index 7) nằm TRƯỚC lưng ghế, nên thân người đè lên ghế. Chuyển cây DOM còn làm 50 SeatHead unmount/mount lại → vẽ lại chibi, có thể chớp trống lúc vào và ra.
 Sửa: bỏ hẳn renderHeads kiểu nhóm và cả nhóm .cinema-nameplate-row. Đầu LUÔN ở nguyên chỗ trong cinema-seat-row, trước SeatChair; party chỉ thêm class lên phần tử sẵn có.
 Test: giữ tham chiếu 50 phần tử ghế trước party → trong party → sau party vẫn là đúng phần tử cũ (isConnected, ===); đầu nằm trước ghế cùng hàng trong DOM.

LỖI 2 - cả rạp chỉ nhích 5 px cùng lúc. Mẫu: từng người nhún riêng.
 Mỗi đầu và bảng tên có --hype-hop = 13 % chiều cao đầu (px), --hype-delay âm theo cột (-0,055 s × cột).
 Đầu: translateY(0 → -hop → 0), nghiêng -7° rồi +7° ở hai nhịp kế tiếp, gốc 50 % 100 %, chu kỳ 0,95 s, ease-in-out.
 Bảng tên: cùng chu kỳ và delay, 0,9 × hop (hiện là 12 % chiều cao BẢNG TÊN, chỉ ~2 px).
 Party: ghế số chẵn nhún, ghế số lẻ giơ gậy sáng (như mẫu); đủ 50 người cử động. Dùng animation CSS trên transform. Không đạt CPU ≤ +3 điểm thì báo số đo, không tự giảm chuyển động.

LỖI 3 - gậy sáng: đang là thanh kẹo 3 đoạn màu. Mẫu: mỗi gậy MỘT màu theo (hàng×3+cột)%3 trong #ffd34a / #39d0ff / #ff5fb0.
 left = headLeft + 0,86 × rộng đầu; rộng = max(6, 0,085 × rộng đầu); cao = 0,8 × cao đầu; đáy trùng đáy đầu rồi nâng 0,22 × cao đầu.
 Nền linear-gradient(#fff, MÀU 25%, MÀU 62%, #55555c 64%); bóng 0 -15%cao 18%rộngđầu MÀU; không viền; mask mờ dần 66 %→84 %. Đung đưa ±13°, hiện/ẩn mềm 0,3 s.
 Lớp: ngay DƯỚI .cinema-nameplates, trên ghế. Không gậy nào che chữ tên.

LỖI 4 - quầng vàng z-index 4 nằm sau ghế nên không thấy. Đưa lên trên khán giả, dưới bảng tên; ellipse 820×560 tại (50 %, 1330 px), đỉnh alpha ~0,3, cắt trên y=951 để không đụng màn chiếu. Vào/ra 0,35 s.

LỖI 5 - thanh: "CẢ RẠP QUẨY!" bị cắt dấu "!" vì cột 170 px. Dùng grid auto / 1fr / auto. Khi party server trả energy 0, nên thanh phải chạy 100 → 0 % theo thời gian còn lại của partyUntilMs, không đứng ở 0.
 Test: scrollWidth ≤ clientWidth của hai nhãn; fixture party dùng energy 0 như server thật.

LỖI 6 - CinemaHypeBar: MutationObserver theo dõi style của cả stage và đo getBoundingClientRect mỗi lần, dễ giật khi đang chiếu video. Bỏ; chỉ đo khi collisionVersion đổi và đo lại một lần sau 400 ms.

LỖI 7 - dashboard: lúc bật nút vẫn xám, chữ "BẬT" dễ hiểu nhầm là "bấm để bật". Đổi: bật = nền vàng sáng, chữ "ĐANG BẬT"; tắt = xám, "ĐANG TẮT". Chữ nhỏ nhất 13 px.

ẢNH NỘP, có nguồn video đang chiếu trên màn, bằng dữ liệu theo server thật: (a) 1 người quẩy + 1 người đèn; (b) cả rạp quẩy, hai khung cách nhau 0,25 s; (c) dashboard bật và tắt. Phóng to 3 vùng: hàng 6, hàng 1 + thanh, một gậy. Tự đặt cạnh mẫu trước khi report.
