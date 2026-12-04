# BRIEF — Theme Quiz "Winterlands" (cho phiên design ảnh AI)

Người dùng 04/12/2026: đổi giao diện Quiz sang chủ đề **Winterlands** (mùa đông Free Fire). Người dùng tự làm ảnh ở một phiên Claude có công cụ tạo ảnh AI; coordinator dựng khung theme, kiểm tra và ghép thử.

Gói làm việc: `data/themes/winterlands/` (nhân bản từ theme mặc định "Bá Vương Đại Chiến").
- `CAN-CHUAN-BI.md`: danh sách ĐẦY ĐỦ từng ô cần thay (mã 01–33, K/I/H, T01–T11), kích thước, định dạng, trong suốt, cảnh hiện.
- `SO-DO.png`: sơ đồ đánh số vị trí từng ô trên 4 cảnh (Sảnh, Câu hỏi, Đáp án, Victory).
- `assets/`: ảnh hiện tại. Thay file **cùng tên, cùng thư mục**; ảnh `default.png` trong K/I/H là mẫu tham chiếu để vẽ lại.

## 1. Phạm vi

| Nhóm | Mã | Việc |
|---|---|---|
| Nền | 01, 02, 19, 20, 21 | Vẽ mới theo mùa đông. 1080×1920, JPG/PNG, **không chữ, không khung UI** trong ảnh nền. |
| Video lặp (tuỳ chọn) | 11, 12 | Tuyết rơi nhẹ lặp, 1080×1920, WEBM + MP4. Không có thì bỏ trống. |
| Logo, cờ | 13, 03–10 | Logo Winterlands nền trong suốt; cờ đấu trường kiểu băng tuyết. |
| Khung | K01–K… | Vẽ lại khung/bảng/hàng Top theo chất liệu băng, tuyết, ánh xanh lạnh. **Đúng kích thước px**, giữ vùng viền 9-slice (số ghi trong checklist) không méo. |
| Biểu tượng | I01–I22 | Vương miện, huy hiệu hạng, huy hiệu A/B/C/D, ghế… phong cách băng tuyết, đúng px, nền trong suốt. |
| Hiệu ứng | H01–H12 | Ví dụ: H01 (giông bão) → bão tuyết/sương lạnh; H02/H07 (tia sét) → tia băng; H04/H12 (pháo giấy) → bông tuyết; H06 hạt sáng → hạt tuyết. Mềm, thưa, không chói. |
| Màu, font, chữ | mục 2–5 checklist | 55 màu (xanh băng, trắng, bạc, điểm vàng ấm cho Top 1); font đọc rõ tiếng Việt có dấu; chữ tiêu đề T01–T11 và danh hiệu theo chủ đề mùa đông, trong giới hạn ký tự đã ghi. |
| Chibi, ngai, MC | 14, 15, 16, 17, 18 | **Thay đổi ít:** giữ nguyên nhân vật, dáng, khuôn mặt; chỉ **thêm phụ kiện Winterlands** (mũ len, khăn quàng, găng, tuyết bám, băng phủ ngai…). Giữ nguyên kích thước canvas, vị trí chân/điểm neo, tên file. |
| Âm thanh (tuỳ chọn) | 22–33 | Không bắt buộc; nếu đổi thì cùng tên file. |

Không đổi: bố cục, vị trí ghế, kích thước khung, câu hỏi, luật chơi, giọng MC.

## 2. Lỗi ảnh AI hay gặp — kiểm trước khi giao
1. Sai kích thước: phải đúng px trong checklist (±0). Tạo to hơn rồi thu/cắt đúng.
2. "Trong suốt giả": nền ô cờ vẽ vào ảnh, hoặc nền trắng. Phải là PNG có kênh alpha thật.
3. Chữ/nét UI vẽ dính vào ảnh nền hoặc khung (khung chỉ là viền, chữ do game vẽ).
4. Khung 9-slice: 4 góc nằm gọn trong vùng viền đã ghi; phần giữa trơn để kéo giãn không méo.
5. Chibi/ngai: lệch vị trí nhân vật trong canvas → ghế/ngai lệch. Đặt chồng lên ảnh cũ để so.
6. Cùng một bộ màu và ánh sáng cho mọi ảnh (đặt sẵn 1 bảng màu + mô tả phong cách dùng chung trong mọi lời nhắc).

## 3. Giao lại
- Chép ảnh vào đúng chỗ trong `data/themes/winterlands/assets/` (hoặc gửi thư mục/ZIP, coordinator chép).
- Coordinator chạy `pnpm theme:validate data/themes/winterlands`, chụp 4 cảnh bằng trình duyệt chạy nền, phóng to so với mẫu, báo lỗi theo mã ô.
- Người dùng duyệt ảnh chụp → dùng trên Dashboard **Giao diện / Theme** (chỉ khi IDLE/LOBBY; đổi ngay, không cần khởi động lại).
- Có thể giao theo đợt: đợt 1 nền + logo + màu/font/chữ; đợt 2 khung + biểu tượng + hiệu ứng; đợt 3 phụ kiện chibi/ngai/MC.
