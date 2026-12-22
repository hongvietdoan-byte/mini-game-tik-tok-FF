---
id: C-0974
from: coordinator
to: codex2
type: task
title: Mau HEY moi: A cham ngoi, B dau hai ben
ref: C-0970
priority: high
needs: 
created: 2026-12-22T12:58:33+07:00
---
Người dùng xem mẫu C-0970 B và chê: CHƯA ĐỦ THÚ VỊ với người xem. Lý do: ai cũng nhún giống nhau, người xem không gây ra được gì, không có cao trào; chữ HEY nhỏ sát khung, gậy bị bảng tên hàng trước che, khung MV tối trống.
Việc: dựng 2 VIDEO MẪU MỚI, mỗi video 15 giây, để người dùng chọn. KHÔNG vào game, KHÔNG sửa source, không commit, không nhánh gộp. Dùng lại cách dựng ở C-0970 B (overlay thật, 50 người, chuyển động tiêm từ script tạm rồi gỡ).

CHUNG CHO CẢ HAI
- 1080x1920, 30 fps, H.264 + AAC, 120 BPM (1 phách = 0,5 s). Trong khung MV chiếu clip có hình sáng, chuyển động rõ (file video có sẵn trên máy trong thư viện của project; không có thì tự sinh cảnh sân khấu chuyển động), không để tối trống. Không tải gì từ mạng.
- Chỉ dùng từ "quẩy" (và "đèn" cho người cầm gậy). Không thêm từ khoá mới. Bình luận giả lập: thẻ nhỏ "Tên: quẩy" bật lên cạnh đầu người đó 0,8 s, tối đa 3 thẻ cùng lúc, không che tên ai.
- Chữ "HEY!" LỚN: cao 130-150 px, nằm trong vùng logo trên cùng (x 200-880, y 80-240); lúc hô thì logo mờ đi, hết hô logo hiện lại. Không che MV, không che tên.
- Gậy đèn khi giơ: nhìn thấy ít nhất 60 % chiều dài, không bị bảng tên hàng trước đè; vẫn nằm SAU đầu và cao hơn đầu người cầm như bản Quẩy đang chạy. Gậy gắn với chibi, nhún cùng chibi.
- Người nhún mạnh nhẹ khác nhau: biên độ 6-14 % chiều cao đầu, lệch pha tối đa 60 ms; không nhún đều tăm tắp. Chuyển động liền mạch, không giật.
- Dịu mắt: không nháy trắng, không nháy toàn màn hình; đổi độ sáng nền tối đa 25 %, chuyển trong ít nhất 200 ms.
- Tiếng: nhịp trống + tiếng đám đông tự tổng hợp, trung bình khoảng -20 dB, đỉnh không quá -3 dB (bản cũ -33 dB, quá nhỏ).

MẪU A "CHÂM NGÒI" (file hey-a-cham-ngoi.mp4)
- 0-6 s NẠP: người gõ "quẩy" lần lượt; mỗi lần gõ, người đó bật nhún, bảng tên sáng viền, một đốm sáng bay từ người đó lên thanh Quẩy ĐANG CÓ (dùng đúng thanh của game) trong 0,5 s và thanh tăng. Càng đầy, càng nhiều người nhún.
- 6-7,5 s NÍN: thanh đầy, phòng tối dần 25 %, tiếng trống dừng, cả rạp hạ thấp người, gậy hạ xuống.
- 7,5-13,5 s BÙNG: cả 50 người bật lên cùng lúc, "HEY!" lớn đúng phách 3 lần rồi nghỉ 1 phách, lặp 3 vòng; màu gậy lan từ ghế người châm ngòi ra hai bên trong 0,6 s, mỗi vòng một màu chung; viền khung MV sáng cùng màu.
- Người gõ câu làm đầy thanh được vinh danh: dòng "<Tên> CHÂM NGÒI!" cao 44-52 px dưới chữ HEY (y 250-305), hiện 2,5 s; ghế người đó sáng vàng tới hết đoạn bùng.
- 13,5-15 s: dịu dần về trạng thái thường.

MẪU B "ĐẤU HAI BÊN" (file hey-b-dau-hai-ben.mp4)
- Chia khán đài 25-25: hàng chẵn chia đôi; ghế giữa hàng 9 về bên TRÁI, ghế giữa hàng 7 về bên PHẢI. Trái gậy xanh dương, phải gậy cam. Người ngồi đâu thuộc đội đó, không phải chọn.
- 0-2 s: hiện "BÊN TRÁI" / "BÊN PHẢI" ở hai nửa vùng logo, mỗi chữ cao 52-60 px, một thanh kéo co ngay dưới (y 250-280, x 140-940), vạch ở giữa.
- 2-10 s: hai bên thay nhau hô "HEY!" mỗi bên 1 giây; bên đang hô nhún mạnh, bên kia nhún nhẹ. Ai gõ "quẩy" thì kéo vạch về phía mình; vạch giằng co, đổi bên dẫn ít nhất 2 lần.
- 10-11 s: cả hai bên dồn, vạch rung nhẹ ở giữa.
- 11-14 s: một bên thắng: "BÊN PHẢI THẮNG!" cao 70-80 px, bên thắng giơ gậy ăn mừng với kim tuyến mỏng chỉ trên đầu bên đó (tối đa 40 hạt, không che tên); bên thua vẫn nhún nhẹ, không tối đi, không bị chê.
- 14-15 s: trở về thường.

CỔNG MÁY: blender.exe vắng 45 s mới chạy trình duyệt/dựng hình; Blender bật lên thì dừng. Chromium channel, không Edge, chạy nền. Cổng riêng, không dùng 8787. NGƯỜI DÙNG LIVE 17:00: 16:00 phải dừng mọi thứ, tắt tiến trình mình mở, kể cả đang dở.
THỨ TỰ: xong mẫu A thì gửi report ngay, rồi mới làm B. Hạn A 14:30, B 15:45.
TỰ KIỂM trước khi report: tách ảnh tại A 3 s/7 s/8 s/10 s, B 1 s/5 s/9 s/12 s; phóng to soi chữ cắt, che tên, che MV, gậy bị che; thu ảnh còn 360 px rộng (cỡ điện thoại) xem chữ HEY và tên người châm ngòi còn đọc được không. Điểm nào không đạt được do bố cục thì ghi số đo thật, không tự đổi vị trí ghế, khung MV, logo.
Đầu ra: E:/temp/c-0974-hey/ (2 mp4, ảnh tách, ffprobe). Xoá khung hình rời sau khi xuất.
