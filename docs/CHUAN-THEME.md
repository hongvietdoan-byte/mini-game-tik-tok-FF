# Chuẩn theme sự kiện: một gói cho cả Quiz và Cinema

Bản 1, 23/12/2026. **Chờ người dùng duyệt.** Làm theo từng bước: [PLAN-THI-CONG-theme.md](PLAN-THI-CONG-theme.md). Lý do và hiện trạng: [PLAN-theme-chung-2-che-do.md](PLAN-theme-chung-2-che-do.md).

Nhãn dùng trong tài liệu:
- **[Có]**: đang chạy thật trong game.
- **[Mới]**: đề xuất, chưa có code.

Chuẩn này mở rộng cách Quiz đang làm (`docs/THEME.md`, `slots.json`, `CAN-CHUAN-BI.md`, `SO-DO.png`), không làm hệ thống thứ hai.

## 1. Nguyên tắc: da tách khỏi máy

| Bên | Được giữ | Không được đụng |
|---|---|---|
| **Gói theme (da)** | Ảnh, màu, font, âm thanh, chữ tiêu đề, danh hiệu | Vị trí, kích thước khung, lớp trên/dưới, luật chơi, câu hỏi, giọng đọc, luật ghế, màu đèn người dùng chọn |
| **Game (máy)** | Vị trí, kích thước, lớp, chuyển động, chọn ô nào lấy ảnh nào | Không ghi thẳng màu/ảnh của một sự kiện vào code |

Bảy luật:

1. **Đổi sự kiện là đổi gói, không sửa code.** Nếu phải sửa code thì chuẩn đang thiếu ô, và phải bổ sung ô vào danh mục.
2. **Mỗi thứ đổi được có đúng một mã ô.** Mã không bao giờ dùng lại cho việc khác.
3. **Gói chỉ là dữ liệu.** Không chứa CSS, code, tọa độ hay link ngoài.
4. **Thiếu ô nào, ô đó dùng mặc định.** Không làm hỏng ô khác.
5. **Ảnh phải khớp nhau thì đi theo bộ:** đủ bộ mới dùng, thiếu một tấm thì cả bộ về mặc định.
6. **Kiểm xong mới được chọn, tải xong mới đổi.** Khán giả không bao giờ thấy màn nửa cũ nửa mới.
7. **Không sửa gói đang dùng.** Muốn sửa thì tạo bản mới, kiểm, rồi chọn.

## 2. Cấu trúc gói

```text
data/themes/<ma-su-kien>/
├── theme.json          tên, màu, font, chữ, danh hiệu, đường dẫn ảnh
├── slots.json          danh mục ô, máy tự tạo, không sửa tay
├── CAN-CHUAN-BI.md     danh sách việc cho người làm hình, máy tự tạo
├── SO-DO.png           sơ đồ đánh số vị trí từng ô, máy tự tạo
└── assets/
    ├── N-nen/          nền
    ├── L-thuong-hieu/  logo, cờ
    ├── K-khung/        khung, bảng, thanh
    ├── I-bieu-tuong/   biểu tượng, ghế
    ├── H-hieu-ung/     hiệu ứng
    ├── V-nhan-vat/     chibi, ngai, MC
    └── A-am-thanh/     nhạc, tiếng
```

**Quy tắc đặt mã**
- Chữ cái là nhóm: N, L, K, I, H, V, A. Chữ T là dòng chữ.
- **Số 2 chữ số là Quiz** (K01, N01…). Giữ nguyên toàn bộ mã đang có.
- **Số 3 chữ số, bắt đầu từ 101, là Cinema** (K101, N101…).
- Ô dùng chung cho hai chế độ giữ mã Quiz: V04 và V05 (MC).
- Tên sự kiện: chữ thường, số, dấu gạch ngang, có năm. Ví dụ `tet-2027`.
- Sửa gói đã duyệt thì thêm đuôi `-v2`, `-v3`. Bản cũ giữ lại để lùi.

Bộ kiểm của server đã nhận mã K/I/H có 2–3 chữ số (`packages/contracts/src/theme.ts`, `ThemeSkinSlotIdSchema`), nên cách đánh số này không phá gói cũ.

## 3. Ba mức làm một sự kiện

Mức nào cũng là gói hợp lệ. Có thể làm Mức 1 trước rồi nâng dần.

| Mức | Quiz | Cinema | Hợp với |
|---|---|---|---|
| **1. Cơ bản** | 9 màu gốc, chữ, logo, nền sảnh, nền câu hỏi, nền chiến thắng | Logo ngang, chữ, màu, nền màn chờ | Sự kiện ngắn, cần nhanh |
| **2. Đủ bộ** | Mức 1 + khung K, biểu tượng I | Mức 1 + bộ rạp, khung bình chọn/kết quả/MC | Sự kiện chính |
| **3. Cao cấp** | Mức 2 + hiệu ứng, chibi, ngai, cờ, âm thanh | Mức 2 + ghế, chibi, vải lụa, nhạc chờ | Sự kiện lớn |

**Lưu ý với Cinema Mức 1:** rạp hiện có tông vàng ấm. Sự kiện tông lạnh như Winterlands mà chỉ đổi màu khung thì dễ lệch với rạp. Trường hợp đó nên làm thêm bộ rạp ở Mức 2.

## 4. Màu

### 4.1 Chỉ chọn 9 màu gốc

Gói hiện có 55 mục màu/font **[Có]**, nhưng phần lớn là biến thể đậm nhạt của 9 màu. Chuẩn mới: người làm hình chỉ điền 9 màu, máy tính ra phần còn lại **[Mới]**, muốn chỉnh tay mục nào vẫn được.

| Màu gốc | Vai trò | Mặc định |
|---|---|---|
| `ink` | Nền tối nhất | `#121632` |
| `deep` | Nền khung, bảng | `#2D387F` |
| `violet` | Màu chủ đạo | `#7049F5` |
| `neon` | Màu chủ đạo sáng | `#B18CFF` |
| `sky` | Viền, ánh sáng phụ | `#8CC8FB` |
| `gold` | Hạng 1, điểm nhấn, đồng hồ | `#FFCC58` |
| `pink` | Điểm nhấn phụ | `#D24470` |
| `coral` | Điểm nhấn ấm | `#E47E5F` |
| `paper` | Chữ chính | `#f7f7ff` |

Sáu màu có ý nghĩa cố định, không tự đổi theo sự kiện: đáp án A, B, C, D, màu **đúng** và màu **sai**. Chỉ đổi khi chỉnh tay.

### 4.2 Màu Cinema

Tám mục đầu đã khai trong gói **[Có]** nhưng màn Cinema chưa đọc. Các mục sau là **[Mới]**. Không điền thì suy từ 9 màu gốc; theme mặc định luôn giữ đúng hình đang có.

Mỗi mục là **một màu đặc**, ghi dạng `#rrggbb` hoặc `rgb(...)`. Độ mờ do game giữ. Chỉ `cinema.top` và `cinema.hype-fill` được dùng chuyển sắc.

| Mục | Dùng ở | Mặc định |
|---|---|---|
| `cinema.background` | Nền sau cùng | `#080706` |
| `cinema.screen` | Nền màn chờ, màn kết | `#06070e` |
| `cinema.frame` | Viền bảng, thanh, bóng MC | `#f0c86e` |
| `cinema.floor` | Sàn | `#06060a` |
| `cinema.lighting` | Quầng sáng quanh khung, bậc ghế | `rgb(255, 170, 60)` |
| `cinema.crowd` | Nền bảng tên khán giả | `rgb(0, 0, 0)` |
| `cinema.text` | Chữ chính | `#faf4e6` |
| `cinema.gold` | Tiêu đề, số, đồng hồ | `#f0c86e` |
| `cinema.text-muted` | Chữ phụ | `#c8c8d7` |
| `cinema.panel` | Nền bảng bình chọn, kết quả, MC | `rgb(8, 10, 22)` |
| `cinema.row` | Nền từng hàng kết quả, ô lựa chọn | `rgb(255, 255, 255)` |
| `cinema.bar-track` | Rãnh thanh phần trăm | `rgb(40, 40, 56)` |
| `cinema.bar-fill` | Phần đã đầy | `rgb(245, 185, 70)` |
| `cinema.chip` | Nền ô đồng hồ, ô tổng phiếu | `rgb(60, 30, 6)` |
| `cinema.top` | Nền bảng tên hạng đầu | chuyển sắc vàng |
| `cinema.top-text` | Chữ bảng tên hạng đầu | `#2d1605` |
| `cinema.step-line` | Vạch sáng bậc ghế, mép sàn | `rgb(255, 214, 140)` |
| `cinema.screen-glow` | Ánh sáng dưới màn chiếu khi không bình chọn | `rgb(40, 120, 255)` |
| `cinema.hype-fill` | Thanh độ cháy | chuyển sắc cam vàng |

**Không theo theme:** màu đèn quẩy (người dùng chọn trên bảng điều khiển) và ánh hắt của video (lấy từ chính video).

**Độ dễ đọc bắt buộc:** chữ thường so với nền tương phản từ 4,5:1; chữ từ 24 px trở lên từ 3:1.

## 5. Danh mục ô

### 5.1 Quiz [Có]

Giữ nguyên, không đánh số lại. Kích thước chi tiết nằm trong `slots.json` và `CAN-CHUAN-BI.md` của gói.

| Nhóm | Mã | Nội dung |
|---|---|---|
| Nền | N01–N06 | Sảnh, câu hỏi, video lặp, chiến thắng, sự kiện chiến thắng, sân khấu |
| Thương hiệu | L01, L02 | Logo, 8 cờ |
| Khung | K01–K14, K17–K42 | 40 khung, bảng, hàng xếp hạng |
| Biểu tượng | I01–I10, I12–I22 | 21 vương miện, huy hiệu, ghế |
| Hiệu ứng | H01–H12 | 12 lớp hiệu ứng |
| Nhân vật | V01–V05 | Chibi, chibi hạng 2–3, ngai, MC tĩnh, MC chuyển động |
| Âm thanh | A01–A12 | Tiếng và nhạc |
| Chữ | T01–T11 | Tên giải, lời chào, nhãn |

### 5.2 Cinema: nền và thương hiệu [Mới]

Kích thước đo từ ảnh đang dùng. Khung hình chuẩn 1080×1920; ảnh rạp gấp đôi để nét.

| Mã | Ô | Kích thước tệp | Trong suốt | Bộ |
|---|---|---|---|---|
| N101 | Rạp | 2160×3840 PNG | Không | **Rạp** |
| N102 | Đèn viền màn | 2160×3840 PNG | Có | **Rạp** |
| N103 | Đèn trên trái | 2160×3840 PNG | Có | **Rạp** |
| N104 | Đèn trên phải | 2160×3840 PNG | Có | **Rạp** |
| N105 | Đèn sàn | 2160×3840 PNG | Có | **Rạp** |
| N106 | Mặt nạ vệt sáng viền màn | 1080×1920 PNG | Có | **Rạp** |
| N107 | Vải lụa đáy | 1080×248 PNG | Có | **Lụa** |
| N108 | Mặt nạ vệt sáng lụa | 1080×248 PNG | Có | **Lụa** |
| N109 | Nền màn chờ | 2064×1210 JPG/PNG | Không | Riêng lẻ |
| L101 | Logo ngang | 1680×484 PNG | Có | Riêng lẻ |

**Vùng cấm của ảnh rạp N101.** Lỗ màn chiếu phải nằm đúng chỗ, không xê dịch:

| | Khung 1080×1920 | Tệp 2160×3840 |
|---|---|---|
| Trái → phải | 23 → 1055 | 46 → 2110 |
| Trên → dưới | 338 → 943 | 676 → 1886 |
| Vát bốn góc | 16 | 32 |

- Logo nằm ở ô 420×121 tại (330, 105): chừa nền yên phía sau, không vẽ chi tiết rối.
- Bóng đèn phải giữ đúng chỗ như ảnh rạp mẫu: điểm lấp lánh và vệt sáng nằm cố định trong game.
- Năm tấm đèn vẽ đè đúng từng điểm ảnh lên N101. Đổi N101 thì phải làm lại cả năm (N102–N106).
- Hàng ghế nằm từ khoảng y = 992 đến 1712: không vẽ sẵn ghế hoặc người vào nền.
- L101 không có thì dùng L01 thu vừa ô. Logo vuông sẽ nhỏ, nên mọi sự kiện có Cinema nên làm L101.
- Hiện game còn nạp hai ảnh sáng lụa trái/phải nhưng CSS đang tắt hẳn, nên không đưa vào chuẩn.

### 5.3 Cinema: khung [Mới]

"Vùng giữ góc" là phần viền không bị kéo giãn, theo thứ tự trên/phải/dưới/trái. Kích thước là khung đang hiện; vùng giữ góc là **đề xuất**, sẽ chốt bằng ảnh ghép thử ở đợt 4.

| Mã | Ô | Kích thước | Vùng giữ góc | Trạng thái ảnh |
|---|---|---|---|---|
| K101 | Bảng bình chọn lớn | 780×552 | 28/28/28/28 | thường |
| K102 | Thanh bình chọn gọn | 976×132 | 22/22/22/22 | thường |
| K103 | Ô đồng hồ | 170×60 | 28/30/28/30 | thường |
| K104 | Ô lựa chọn trên thanh gọn | 300×50 | 14/16/14/16 | thường, dẫn đầu |
| K105 | Bảng kết quả | 928×496 | 28/28/28/28 | thường |
| K106 | Hàng kết quả | 864×70 | 16/18/16/18 | thường, hạng 1 |
| K107 | Bong bóng MC | 832×78 | 20/20/20/20 | thường |
| K108 | Khung thanh độ cháy | 640×16 | 6/8/6/8 | thường |
| K109 | Bảng tên trên ghế | 118×28 | 10/14/10/14 | khán giả, VIP, hạng đầu |

- Ảnh khung **chỉ là khung**, không vẽ chữ. Nội dung nằm trong vùng giữa phải trơn.
- K104, K108, K109 có bề ngang thay đổi theo nội dung; con số trên là cỡ mẫu để vẽ.
- K101, K102, K106 co giãn theo số lựa chọn, nên bắt buộc dùng được ở cả cỡ nhỏ nhất và lớn nhất.
- Thiếu ảnh khung thì game vẽ khung bằng màu ở mục 4.2. Vì thế Mức 1 vẫn đẹp mà không cần ảnh khung.

### 5.4 Cinema: ghế, nhân vật, âm thanh [Mới]

| Mã | Ô | Chuẩn |
|---|---|---|
| I101 | Lưng ghế | 1200×1000 PNG trong suốt; một ảnh dùng cho 50 ghế, mép dưới chạm đáy ảnh |
| V101 | Chibi nhìn từ sau | PNG cao 360, tên tệp theo đúng mã nhân vật đang có; chân chạm đáy ảnh |
| V102 | Hàng ghế đầu | Đúng 12 tệp `front-01.png` … `front-12.png`, cao 1000 |
| A101, A102 | Nhạc chờ 1 và 2 | OGG, lặp liền mạch, âm lượng ngang bài đang dùng |

Người vẽ chibi chỉ thêm phụ kiện (mũ, khăn…). Không đổi mặt, dáng, chiều cao hay điểm chân.

### 5.5 Cinema: chữ [Mới]

| Mã | Nội dung | Đang dùng | Tối đa nên dùng |
|---|---|---|---|
| T101 | Tiêu đề màn chờ | CHƯƠNG TRÌNH SẮP BẮT ĐẦU | 28 ký tự |
| T102 | Tiêu đề bình chọn | CÂU HỎI BÌNH CHỌN | 20 |
| T103 | Nhãn thanh gọn | BÌNH CHỌN | 12 |
| T104 | Tiêu đề kết quả | KẾT QUẢ BÌNH CHỌN | 20 |
| T105 | Nhãn kết quả gọn | KẾT QUẢ | 12 |
| T106 | Dòng nhỏ màn kết | FFA AWARDS | 24 |
| T107 | Tiêu đề màn kết | BUỔI CHIẾU KHÉP LẠI | 24 |
| T108 | Lời cảm ơn | CẢM ƠN BẠN ĐÃ ĐỒNG HÀNH | 40 |
| T109 | Nhãn thanh độ cháy | ĐỘ CHÁY | 10 |
| T110 | Khi cả rạp quẩy | CẢ RẠP QUẨY! | 14 |

Câu hướng dẫn chứa luật (số tim, cách lên ghế, cách bình chọn) **không** đưa vào theme, để đổi theme không làm sai luật. Câu hỏi và lựa chọn bình chọn do người vận hành nhập.

## 6. Yêu cầu tệp

| Loại | Yêu cầu |
|---|---|
| Kích thước | Đúng tuyệt đối theo danh mục, trừ V101 và V102 chỉ cố định chiều cao |
| Trong suốt | PNG có nền trong thật, không phải ô ca-rô vẽ vào ảnh |
| Chữ | Không có chữ trong ảnh, trừ logo |
| Font | WOFF2, đủ dấu tiếng Việt: `Ắ Ế Ộ Ơ Ư Đ` |
| Dung lượng | Không vượt ảnh mặc định cùng ô quá 20%; giới hạn cứng hiện có 50 MB mỗi tệp |
| Hiệu ứng | Mềm, thưa. Không thêm lớp mới, vì mỗi lớp toàn màn đều tốn máy |
| Bản quyền | Có quyền dùng khi live; ảnh gốc không đưa lên git công khai |

## 7. Bộ kiểm tự động

Một lệnh duy nhất: `pnpm theme:check <mã>` **[Mới]**, gộp `theme:validate` **[Có]** và bổ sung phần còn thiếu.

| Kết quả | Trường hợp | Chọn được không |
|---|---|---|
| **ĐỎ** | `theme.json` hỏng; tệp đã khai mà mất hoặc hỏng; sai kích thước; nền trong giả; thiếu tấm trong bộ; lỗ màn chiếu lệch; đường dẫn không an toàn | Không |
| **VÀNG** | Ô còn dùng mặc định; ảnh giống hệt mặc định; màu chưa đổi; chữ dài; tương phản thấp | Được, sau khi xem danh sách |
| **XANH** | Đạt | Được |

Báo cáo viết theo mã ô và cách sửa, ví dụ:

```text
ĐỎ   K105  sai kích thước: cần 928×496, đang 930×496
VÀNG MÀU   9/9 màu gốc giống theme mặc định: có quên đổi màu không?
VÀNG N107  chưa có, đang dùng vải lụa mặc định
MỨC  Quiz: Mức 2 (còn thiếu I05, I14)   Cinema: Mức 1
```

Bốn lỗ hổng của bộ kiểm hiện tại mà bản mới phải bịt:
- Winterlands được báo hợp lệ dù **chưa đổi màu nào**.
- Ảnh nền nhóm N và logo chưa được kiểm kích thước.
- Tệp ảnh JPG/WEBP trong khung chưa được kiểm kích thước.
- Gói mới chép nguyên từ mặc định, nên ô chưa làm trông như đã có.

## 8. Quy trình cho mỗi sự kiện

| Bước | Ai làm | Việc | Kết quả |
|---|---|---|---|
| 1. Đặt đề | Người dùng | Tên sự kiện, chế độ, mức, ảnh cảm hứng | Phiếu 1 trang |
| 2. Tạo gói | Máy | `pnpm theme:new <mã> --name "<Tên>"` **[Có]** | Gói mẫu, danh sách việc, sơ đồ |
| 3. Chốt màu | Người dùng | Duyệt 9 màu trên 2 ảnh mẫu: Quiz và Cinema | Bảng màu cố định |
| 4. Làm hình | Người làm hình | Thay tệp cùng tên, cùng thư mục | Gói đủ ảnh theo mức |
| 5. Kiểm | Máy | `theme:check`, chụp các cảnh ở mục 9 | Báo cáo + bộ ảnh |
| 6. Duyệt | Người dùng | Xem ảnh chụp, phóng to chỗ có chữ | Đồng ý hoặc danh sách sửa theo mã ô |
| 7. Chọn | Người dùng | Bấm **Dùng cho cả hai chế độ**, trước giờ live | Đổi cả Quiz và Cinema |
| 8. Lưu | Máy | `pnpm theme:pack <mã>` **[Có]**, cất ở ổ E | Bản sao lưu |

Sau sự kiện bấm **Về mặc định** hoặc chọn gói khác. Bước 4 có thể chia đợt; mỗi đợt kiểm lại từ bước 5.

## 9. Cảnh phải chụp trước khi duyệt

**Quiz (7):** sảnh chờ; sảnh đủ 30 ghế có người trên ngai; câu hỏi; công bố đáp án; bảng xếp hạng tạm; nghỉ giữa vòng; chiến thắng.

**Cinema (8):** màn chờ; đang chiếu, rạp trống; đang chiếu đủ 50 ghế; bình chọn lớn 6 lựa chọn; thanh gọn 6 lựa chọn; kết quả; MC đang nói; cả rạp quẩy.

Mỗi cảnh dùng **tên dài nhất, câu dài nhất**. So với theme mặc định: mọi khung phải cùng vị trí và kích thước, chỉ khác diện mạo.

## 10. Chọn theme an toàn

| Tình huống | Game phải làm |
|---|---|
| Quiz đang chơi, Cinema đang chiếu, hoặc bình chọn đang mở | Từ chối đổi, nói rõ lý do. Khoá ở server, không chỉ ở nút |
| Đang tải ảnh | Giữ nguyên theme cũ. Tải xong hết mới đổi một lần |
| Một ảnh tải lỗi | Ô đó, hoặc cả bộ chứa nó, dùng mặc định; bảng điều khiển báo mã ô |
| `theme.json` bị sửa hỏng khi đang live | Tiếp tục dùng bản đã nạp trong bộ nhớ |
| Một ảnh bị xoá khi đang live | Chỉ ô đó, hoặc bộ chứa nó, về mặc định; phần còn lại giữ nguyên |
| Khởi động lại mà gói hỏng | Dùng mặc định và báo đỏ trên bảng điều khiển |
| Muốn lùi | Một nút **Về mặc định**, theo cùng khoá an toàn |

## 11. Luật cho người viết code

1. Danh mục ô nằm ở **một chỗ duy nhất** trong code; bộ kiểm, danh sách việc, sơ đồ, trang Theme và hai màn hình đều đọc từ đó.
2. Màu của hai màn hình phải đi qua biến theme. Test tự động chặn khi có thêm màu hoặc đường dẫn ảnh sự kiện ghi thẳng vào code.
3. Mỗi biến có giá trị dự phòng đúng bằng giá trị cũ. **Theme mặc định phải khớp từng điểm ảnh.**
4. Không viết ngoại lệ cho riêng một theme hay một mã ô trong bộ nạp. Ngoại lệ đang có ở K02, K20, K33 chuyển vào danh mục.
5. Thêm ô mới gồm đủ: danh mục, giá trị mặc định, ảnh thử, cảnh chụp. Thiếu một món thì không gộp.
6. Có một **theme thử màu chói, mỗi ảnh ghi mã ô**. Chụp lên là thấy ngay ô nào chưa nối hoặc sai chỗ.
7. Trường mới trong gói luôn là tuỳ chọn, để gói cũ tiếp tục chạy.
