---
id: C-0986
from: coordinator
to: codex2
type: task
title: dot 1 dong nhac nut ca rap que den sang
ref: C-0986
priority: high
needs: 
created: 2026-12-22T20:26:56+07:00
---
Hết live 22/12. Làm tiếp. Người dùng đã duyệt Đợt 1 và mục "que đèn sáng rõ". Lane của bạn: `apps/overlay/*`, `apps/dashboard/*` và E2E của chúng. KHÔNG sửa `packages/*`, `apps/server/*` (Codex 1, C-0985).

Nhánh: `codex2/c-0986-quay-ui` từ `origin/main`. Mỗi mục một commit. Không gộp main.

## A. Dòng nhắc khi chiếu MV (`CinemaHypeBar`, CinemaStage.tsx ~593; cinema.css:479)
Lý do: chữ "Thả tim để lên rạp" chỉ có ở màn chờ (`cinema-idle-threshold`), người vào giữa MV không biết cách có ghế.
- Quẩy BẬT: ô `.cinema-hype-hint` đổi luân phiên mỗi 8 s: `Gõ "QUẨY"` ↔ `Đủ {n} tim là có ghế`. n = `likeRules.audienceThreshold` thật. Bỏ chữ "ĐÈN" khỏi hướng dẫn.
- Quẩy TẮT và media PLAYING: cùng vị trí (left 40, top 951, 1000×36), chỉ có một dòng căn giữa `Thả tim để có ghế · Đủ {n} tim là vào rạp`, không có thanh.
- Chữ 24 px/36 px, màu và bóng như thanh hiện tại. Khoảng cách thanh–chữ giữ 16 px. Cột chữ rộng CỐ ĐỊNH theo câu dài nhất, thanh không được co giãn khi đổi câu. Đổi câu bằng opacity 300 ms, không trượt, không nháy. reduced-motion thì đổi thẳng.
- Giữ luật `data-yielded` (nhường bong bóng MC và thẻ bình chọn) cho cả hai trường hợp. Không che video, khán giả, bảng tên. Màn chờ giữ nguyên, không hiện trùng hai dòng.
- Ca biên: n = 50, 100, 1000; REST ("NGHỈ LẤY SỨC · 30s"); PARTY; bật/tắt Quẩy giữa MV; tạm dừng; hết video.

## B. Que đèn không bị lớp tối phủ
Gốc: `.cinema-house-dim` z7 phủ lên khán giả z5. Cách làm đã chọn, KHÔNG dùng CSS filter và không làm tối từng ảnh:
- Thêm một lớp `cinema-hype-lit-sticks` trên lớp tối, dưới bảng tên và thanh Quẩy. Lớp này chỉ vẽ PHẦN QUE NHÔ TRÊN ĐẦU của từng người đang có đèn; phần dưới đỉnh đầu bị cắt, nên que vẫn nằm SAU đầu (người dùng đã chốt).
- Que gốc trong `HypePerson` giữ nguyên. Bản trên lớp tối dùng chung vị trí, màu (`--hype-led-*`), pha sóng, độ nhún và trạng thái enter/shown/exit, lệch ≤ 1 px. Người và đèn vẫn liên kết theo playerId, đổi ghế hoặc rời ghế không để lại que mồ côi.
- Điểm cắt lấy từ biên ảnh thật của nhân vật tại vị trí que, không đoán một số chung. Que hàng trước vẫn được che lên người hàng sau như hiện nay; que hàng sau không được đè lên đầu hàng trước.
- Đạt khi: phòng tối 55 %, phần que nhô trên đầu sáng ≥ 95 % so với lúc không tối (đo pixel, ghi số); khán giả, ghế, tường vẫn tối như cũ (chênh ≤ 2/255); MV không đổi; không khung chữ nhật, không mép cắt lộ.
- CPU lúc cả rạp quẩy: so main với nhánh, cùng máy, xen kẽ, ghi số thô. Tăng quá 1 điểm % thì dừng và báo, đừng tự đổi hướng.

## C. Bảng điều khiển (CinemaPage.tsx ~882)
- Nút `Cả rạp quẩy` ngay cạnh công tắc, cùng chiều cao, cách 12 px, `data-testid="cinema-hype-party"`. Gọi `POST /api/cinema/hype/party` body `{ commandId, expectedRevision }`, ack như `/api/cinema/hype`. Codex 1 push route này trước; trong lúc chờ dùng mock client.
- Quẩy tắt: nút khoá, title "Bật Quẩy trước". Đang bùng cháy: khoá, chữ `Đang quẩy · 7s` đếm theo giờ máy chủ. Đang nghỉ: vẫn bấm được. Bấm liên tiếp chỉ gửi một lệnh; lỗi 409 hiện message của máy chủ.
- Chữ hướng dẫn: `Người xem gõ "quẩy" để nhún và giơ đèn · bật tới khi bạn tắt`; title của công tắc sửa tương ứng.
- Không tràn, không chồng ở rộng 900, 1100, 1360, 1920. Nút không đổi bề rộng khi đổi chữ.

## Test và bằng chứng
- Unit + E2E cho từng ca trên; bbox cho dòng nhắc (không giao với màn chiếu, MC, thẻ bình chọn, bảng tên, bong bóng) và nút. Kiểm lại: ghế không chớp, nhân vật vào lần lượt (3caf0141).
- Ảnh phóng to để ngoài git ở `E:/temp/c-0986/`: dòng nhắc Quẩy bật (2 câu) và tắt; REST; que đèn trước/sau cùng khung lúc 1 người, 24 người, cả rạp; bảng điều khiển ở 4 bề rộng. Kèm video 10 s cả rạp quẩy trong phòng tối.
- Cổng máy C-0806 (8787/Blender/OBS/LIVE Studio/HD-Player thì chờ). Chromium, không Edge, chạy nền. Test không phụ thuộc dữ liệu ngoài git. Dọn thứ mình tạo. Không commit ảnh.

## Trình tự
ACK → A → C → B → report: SHA, bảng từng mục, số test đạt/trượt thật, đường dẫn ảnh, phần chưa kiểm. E2E đủ chạy sau khi ghép với C-0985, chờ mình báo. Đèn disco, pháo bông, "Đấu hai bên": CHƯA làm.
