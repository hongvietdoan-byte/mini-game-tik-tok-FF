# Kế hoạch: một theme cho cả Quiz và Cinema, bảng điều khiển gọn hơn

Ngày 23/12/2026. Chỉ rà soát và lập kế hoạch, **chưa sửa dòng code nào**. Chờ người dùng duyệt.

- **[Đã kiểm]**: đọc thẳng code trên `main` (`cbfa41dd4`), tệp theme trên máy, hoặc tra graphify rồi đối chiếu bằng `git grep`.
- **[Suy đoán]**: chưa có bằng chứng trực tiếp.
- Chưa mở game để xem, chưa chạy test, vì máy đang dùng để đo hiệu năng. Mọi nhận xét "lên hình ra sao" còn phải chụp ảnh kiểm lại.
- Đồ thị graphify cũ hơn `main` vài commit, nên số dòng dưới đây lấy từ code thật.

## 1. Tóm tắt

1. **Quiz vẫn giao diện cũ vì Winterlands chưa được bấm chọn.** Gói ảnh đã có trên máy, nhưng cài đặt vẫn là `default`.
2. **Winterlands mới có ảnh và chữ, chưa có màu.** Cả 55 màu vẫn là tím/vàng cũ. Chọn ngay thì khung băng sẽ đi với chữ và viền màu cũ.
3. **Cinema có sẵn "ổ cắm" theme nhưng chưa nối dây.** Gói theme khai được 8 màu và 5 ảnh Cinema; màn Cinema chỉ dùng 1 ảnh (nền chờ).
4. **Không cần làm hệ thống theme mới.** Hai chế độ đã dùng chung một theme đang chọn. Việc cần làm là nối phần Cinema vào đó.
5. **Bảng điều khiển chưa có chỗ dán link câu hỏi.** Chỉ có công cụ nhập Excel bằng dòng lệnh.
6. **Có một lỗ hổng an toàn cần bịt trước:** khoá đổi theme chỉ nhìn trạng thái Quiz, nên vẫn đổi được theme khi Cinema đang chiếu MV.

## 2. Hiện trạng

### A. Quiz và Winterlands

**Vì sao vẫn thấy giao diện cũ [Đã kiểm]**
- `data/theme-settings.json` trên máy ghi `activeThemeId: "default"`. Thư mục `data/themes/winterlands` có đủ 773 tệp, bằng số tệp gói mặc định.
- Khi đang chọn `default`, game cố ý bỏ qua ảnh và màu trong gói, dùng giao diện gốc (`apps/overlay/src/theme.tsx:140-142`, `:163`, `:176`). Vì vậy sửa tệp trong gói `default` cũng không thấy gì đổi.
- Thư mục `data/` không nằm trong git: chuyển sang máy khác thì phải chép gói theme theo.
- Cách chọn: trang **Giao diện / Theme** → chọn Winterlands → **Dùng theme này** (`apps/dashboard/src/ThemePage.tsx:179-224`). Chỉ được khi Quiz chưa mở vòng (`apps/dashboard/src/themeManagement.ts:8-16`).

**Winterlands còn thiếu gì [Đã kiểm, so từng tệp với gói mặc định]**

| Phần | Đã làm | Còn giống mặc định | Cần làm |
|---|---|---|---|
| Nhân vật, chibi, MC tĩnh | 436/447 tệp | MC chuyển động (V05) chưa có | Không bắt buộc: thiếu thì dùng MC tĩnh |
| Logo, cờ | 9/11 tệp | 2 tệp còn lại | Không bắt buộc |
| Nền (sảnh, câu hỏi, chiến thắng) | Cả 5 nền chính | Không có video nền lặp | Không bắt buộc |
| Khung | 40/84 tệp | Nguyên thư mục: K18 đếm ngược, K30 sân khấu chiến thắng, K32 hàng đồng hạng, K34 nền bậc khán đài | Chụp ảnh rồi người dùng quyết có vẽ thêm |
| Biểu tượng | 17/42 tệp | I05, I14, I15, I16 | Như trên |
| Hiệu ứng | 9/24 tệp | H01, H02, H03 (vốn đang ẩn) | Giữ nguyên |
| **Màu** | **0/55** | **Toàn bộ vẫn tím/vàng** | **Việc chính: làm bộ màu băng** |
| Font | Chưa khai | Dùng font mặc định | Không bắt buộc |
| Âm thanh A01–A12 | 0 | Toàn bộ | Không bắt buộc |
| Chữ | 7 dòng (tên giải, lời chào…) | Nhãn "ĐANG CHƠI", "VÒNG", "BXH TRỰC TIẾP" | Dùng chung được |
| Danh hiệu | 0 | Toàn bộ | Người dùng quyết |

Số tệp không phải số ảnh còn thiếu: mỗi thư mục có cả ảnh tham chiếu và tệp hướng dẫn. K18 cố ý để gần trong suốt nên giống mặc định là đúng (`docs/HANDOFF.md:171`).

- Màu có tác dụng thật: riêng CSS của đấu trường có 447 dòng đọc màu theme (`apps/overlay/src/v3/arena.css`).
- Gói từng được kiểm hợp lệ ngày 04/12 (`docs/HANDOFF.md:167`). Lần này chưa chạy lại.
- Trang **Kiểm tra kết nối** vẫn ghi "Theme Pack chưa triển khai" (`apps/server/src/app.ts:1913`). Dòng này đã lỗi thời và dễ gây hiểu nhầm.

**"Đính link câu hỏi"**
- [Đã kiểm] Trang Duyệt câu hỏi có lọc, duyệt, từ chối, duyệt hàng loạt và chủ đề ưu tiên. Không có ô dán link hay nhập tệp; mục sửa câu ghi "sắp có" (`apps/dashboard/src/QuestionReviewPage.tsx:166`).
- [Đã kiểm] Đã có bộ nhập Excel chạy bằng dòng lệnh: xem trước, sao lưu, rồi mới ghi; câu mới hoặc câu sửa quay về "chờ duyệt" (`packages/persistence/src/question-xlsx-import.ts:402`, `docs/HUONG_DAN_LIVE.md:80-87`).
- [Đã kiểm] Ô dán link hiện có chỉ dành cho video Cinema (`apps/dashboard/src/CinemaLibraryPanel.tsx:243-247`).
- [Suy đoán] Cách hiểu hợp lý nhất: **dán link một bảng câu hỏi (Google Sheet) để nạp cả bộ**. Có thể hiểu khác là gắn ảnh/video cho từng câu. Hai việc này khác hẳn nhau nên để ở câu hỏi 1.

### B. Cinema: phần nào đổi theo theme

| Thành phần | Theo theme? | Bằng chứng |
|---|---|---|
| Ảnh nền màn hình chờ | **Có** | `CinemaStage.tsx:1207`, `:1231`, `:1550` |
| MC (ảnh tĩnh, chuyển động) | **Có**, dùng chung với Quiz | `CinemaMc.tsx:43` → `v3/mc/mc-sequence-player.tsx:87` |
| 8 màu Cinema | Khai và gửi tới màn hình, **không nơi nào dùng** | `packages/contracts/src/theme.ts:19-22`; `theme.tsx:168-172` |
| Logo | Có ổ cắm, **chưa nối** | `CinemaStage.tsx:105`, `:1616`, `:1639`; `CinemaFxLayer.tsx:166` |
| Vải lụa/màn (`curtain`) | Có ổ cắm, **chưa nối** | `CinemaStage.tsx:107`, `:109`, `:116-119` |
| Chibi khán giả, hàng đầu | Có ổ cắm, **chưa nối** | `cinemaAudience.ts:15-16`, `:151-156` |
| Ảnh rạp | Cố định, chưa có ổ cắm | `CinemaStage.tsx:106`, `:1634` |
| Lớp đèn rạp (5 ảnh) | Cố định, chưa có ổ cắm | `CinemaStage.tsx:108`, `:110-115` |
| Ghế | Cố định, chưa có ổ cắm | `cinemaAudience.ts:17`; `cinema.css:241-242` |
| Màu bảng tên, bình chọn, kết quả, MC, thanh độ cháy, bậc ghế | Cố định, khoảng 158 chỗ ghi màu | `cinema.css`, ví dụ `:258-280`, `:322-376`, `:406-410`, `:468-490` |
| Font | Cố định | `cinema.css:14`, `:314`, `:411` |
| Chữ tiêu đề, lời chào, lời kết | Cố định, có chữ "FFA AWARDS" | `cinemaText.ts:32-60`; `CinemaStage.tsx:773-776`, `:1454-1455`, `:1525` |
| Nhạc chờ | Danh sách cố định | `packages/contracts/src/index.ts:1200-1201` |
| Màu đèn quẩy | Cài đặt của người dùng | Giữ nguyên, theme không được ghi đè |

Trong bảng, tệp không ghi thư mục nằm ở `apps/overlay/src/cinema/`; `theme.tsx` và `v3/` nằm ở `apps/overlay/src/`.

- **Ràng buộc quan trọng:** vị trí màn chiếu được đo từ chính ảnh rạp (`cinemaMediaBox.ts:8`). Ảnh rạp mới phải giữ đúng khung màn; lệch vài điểm ảnh là video lòi ra khỏi khung.
- Trang Theme chỉ có ảnh xem trước của Quiz (`ThemePage.tsx:22-30`).
- Hiện có công cụ riêng tạo gói chỉ cho Cinema (`tools/cinema-theme.mjs`). Nên chuyển sang bổ sung vào gói chung, tránh hai gói lệch nhau.

### C. Hai chế độ đã chung đến đâu [Đã kiểm]

- Một tệp `theme.json` đã khai được cả phần Quiz lẫn phần Cinema (`packages/contracts/src/theme.ts:319-321`).
- Chỉ có một theme đang chọn cho cả game. Gói hỏng hoặc mất thì server quay về mặc định (`apps/server/src/theme-store.ts:371-378`).
- **Lỗ hổng:** nút đổi chỉ bị khoá theo trạng thái Quiz (`themeManagement.ts:8-12`). Server không kiểm tra gì thêm (`apps/server/src/app.ts:1380-1389`). Đang chiếu MV hoặc đang mở bình chọn vẫn đổi được. Hiện ít hại vì Cinema gần như chưa đọc theme; **nối thêm màu và ảnh vào thì thành rủi ro thật**.

## 3. Gói theme chung cho mỗi sự kiện

Một thư mục `data/themes/<tên-sự-kiện>/`, một nút **Dùng cho cả hai chế độ**.

| Nhóm | Dùng chung | Riêng Quiz | Riêng Cinema |
|---|---|---|---|
| Bắt buộc | Logo; màu nền, màu nhấn, màu chữ | 55 màu (phần lớn pha từ bảng màu chung); nền sảnh, câu hỏi, chiến thắng; khung | 8 màu; ảnh nền chờ |
| Nên có | MC; tên sự kiện, lời chào, lời kết | Ngai, cờ, biểu tượng, danh hiệu | Ảnh rạp + bộ lớp đèn, vải lụa |
| Có thì tốt | Font | Bộ chibi, âm thanh, video nền | Ghế, chibi nhìn từ sau, hàng đầu, 2 bài nhạc chờ |

Quy tắc:
- **Thiếu món nào thì món đó dùng mặc định**, các món khác vẫn đổi.
- Logo Cinema: ưu tiên logo Cinema riêng, rồi logo chung, rồi logo hiện tại.
- Ảnh rạp và lớp đèn đi **theo bộ**: thiếu một tấm hoặc sai kích thước thì cả bộ về mặc định, để đèn không lệch rạp.
- Theme không được đổi bố cục, vị trí khung, câu hỏi, giọng đọc, luật ghế và màu đèn người dùng đã chọn.
- Chưa bấm chọn theme mới thì màn hình phải **giống từng điểm ảnh** với hiện tại.

## 4. Bảng điều khiển

### Quiz: toàn bộ các khối

| Khối | Gồm | Nhóm |
|---|---|---|
| Trạng thái trận | Số liệu vòng, đáp án đúng, phân bố A–D, giọng MC, cảnh báo | Luôn cần |
| Lệnh chính | Mở sảnh, Bắt đầu vòng, Tạm dừng, Tiếp tục, Tiếp, Bật Auto, Vòng mới | Luôn cần |
| Lệnh cứu sự cố | Bỏ qua câu, Huỷ câu, Chơi lại vòng, Dừng phiên, Gửi lại lệnh, khôi phục phiên | Luôn cần |
| Kết nối TikTok | Trạng thái, Kết nối, Ngắt, Kết nối lại | Luôn cần |
| Bảng tải | Mức tải máy | Luôn cần |
| Bảng xếp hạng | Danh sách, mở overlay | Luôn cần |
| Ẩn tên | Trang Kiểm duyệt tên: ẩn/hiện, ẩn nhiều tên | Luôn cần |
| MC nói | Ô nhập, Đọc giọng, Gửi, Lưu mẫu, câu mẫu, hàng chờ | Thỉnh thoảng |
| Tự bắt đầu, chờ giọng câu 1 | Bật/tắt, Tạm dừng, Bắt đầu ngay | Thỉnh thoảng |
| Người thắng | Top 3 từng vòng | Thỉnh thoảng |
| Chẩn đoán, vùng an toàn, lưới | Thông tin kỹ thuật | Thỉnh thoảng |
| Duyệt câu hỏi, chủ đề ưu tiên | Lọc, duyệt, từ chối, tỉ lệ ưu tiên | Trước buổi |
| Tạo phiên | Nguồn, tên, từ khoá giành ghế, số câu, thưởng tốc độ, giọng MC, chờ giọng, tài khoản, seed | Trước buổi |
| Kiểm tra kết nối | 9 bước, Làm mới, tự kiểm | Trước buổi |
| Từ chặn, ngoại lệ, lịch sử | Trong trang Kiểm duyệt tên | Cài một lần |
| Bù độ trễ LIVE | Số giây, Áp dụng | Cài một lần |
| Giao diện HUD | Chữ, logo, nền, xem thử, về mặc định | Cài một lần |
| Giao diện / Theme | Chọn theme, màu, ô ảnh, danh hiệu | Cài một lần |
| OBS / LIVE Studio, trình hướng dẫn, Operator ID | Link nguồn hình, hướng dẫn, mã người điều hành | Cài một lần |
| Giả lập (MOCK) | Người ảo, rớt/khôi phục mạng, bình luận thử | Cài một lần (chỉ khi thử) |

### Cinema: toàn bộ các khối

| Khối | Gồm | Nhóm |
|---|---|---|
| Phát video | Phát ngay, Tạm dừng, Video kế tiếp, tua, âm lượng, Lặp video, xem trước | Luôn cần |
| Quẩy | Quẩy cùng MV, Cả rạp quẩy | Luôn cần |
| Bình chọn | Câu hỏi, dòng phụ, lựa chọn, thời gian, kiểu hiển thị, cho đổi ý, Mở, Đóng ngay, Xoá, Câu hỏi mới | Luôn cần |
| Bảng tải | Mức tải máy | Luôn cần |
| Chọn video | Danh sách, Chọn | Luôn cần |
| Kết nối TikTok | Nguồn, trạng thái; đang ẩn sau công tắc (`CinemaPage.tsx:46`, `:1292`) | Luôn cần (đang chờ làm lại) |
| MC nói | Ô nhập, Đọc giọng, Gửi, câu mẫu, hàng chờ | Thỉnh thoảng |
| Nhạc chờ | Bật, âm lượng, chế độ, bài, trước/tạm dừng/kế | Thỉnh thoảng |
| Đèn quẩy | Màu, kiểu sáng, tốc độ, gõ nhịp, theo nhạc MV, độ sáng, xem thử, về mặc định | Thỉnh thoảng |
| Hẹn giờ | Đặt giờ phát, huỷ lịch | Thỉnh thoảng |
| Top 20 thả tim | Danh sách, đặt lại | Thỉnh thoảng |
| Thêm/xoá video, video nền | Gắn link, mở từ máy, dùng làm nền | Trước buổi |
| Đèn phòng, lấp lánh, ánh hắt | Tự động/thủ công, độ tối, tốc độ | Cài một lần |
| Cách xếp ghế | Phương án A/B/C, nhịp đổi ghế | Cài một lần |
| Trạng thái hệ thống | Lượt tải, ghi chú khởi động lại | Cài một lần |

### Bố cục đề xuất (cần duyệt mẫu hình trước khi làm)

Hiện thanh trên có tới 9 nút trang ngang hàng nhau (`apps/dashboard/src/main.tsx:599-609`). Đề xuất gom còn 3 mục:

1. **Điều khiển**: chỉ hiện chế độ đang chạy.
   - Thanh trạng thái luôn thấy: chế độ, TikTok, mức tải, cảnh báo, theme đang dùng.
   - Quiz: trạng thái trận bên trái; lệnh chính và lệnh cứu sự cố bên phải; bảng xếp hạng và ẩn tên nhanh ở dưới.
   - Cinema: phát video và Quẩy bên trái; bình chọn bên phải; danh sách video ở dưới.
   - Nhóm "Thỉnh thoảng" nằm trong các ngăn gập, bấm một lần là mở.
2. **Chuẩn bị**: đi theo thứ tự trước buổi: chọn theme → câu hỏi → video → kết nối → kiểm tra.
3. **Cài đặt**: nhóm "Cài một lần"; phần giả lập và chẩn đoán nằm trong mục **Nâng cao**.

**Không bỏ chức năng nào.** Lệnh cứu sự cố không bao giờ nằm trong ngăn gập.

## 5. Các đợt làm

Mỗi đợt gộp riêng được. Code của Cinema chỉ bắt đầu **sau khi** nhánh `coordinator/nhac-cho-binh-chon` vào `main`, vì nhánh đó đang sửa cùng `CinemaStage.tsx`, `cinema.css`, `cinemaText.ts` và `CinemaPage.tsx`.

| Đợt | Việc | Xong khi | Cách lùi |
|---|---|---|---|
| **1. Winterlands cho Quiz** | Làm bộ màu băng; chụp sảnh, câu hỏi, công bố, chiến thắng; người dùng duyệt rồi mới chọn. Không sửa code | Gói báo Hợp lệ; chữ dễ đọc trên cả 4 cảnh; bố cục không xê dịch; người dùng duyệt ảnh | Chọn lại Mặc định; giữ bản sao `theme.json` cũ |
| **2. Khoá an toàn khi đổi theme** | Server và nút cùng chặn khi Quiz đang chơi, Cinema đang chiếu hoặc bình chọn đang mở; sửa dòng "Theme Pack chưa triển khai" | Test: gọi thẳng server khi đang chiếu cũng bị từ chối, kèm lý do dễ hiểu | Hoàn tác một commit |
| **3. Cinema: màu, logo, chữ** | Nối 8 màu và logo; thêm ô chữ Cinema vào gói. Mỗi chỗ giữ màu cũ làm dự phòng | Theme mặc định giống từng điểm ảnh; theme thử đổi đúng; thiếu màu/logo thì về cũ; đo tải không nặng hơn | Công tắc "Cinema theo theme", mặc định tắt |
| **4. Một nút cho cả hai** | Trang Theme thêm ảnh xem trước Cinema, danh sách món còn thiếu, nút **Dùng cho cả hai chế độ** và **Về mặc định** | Chọn một lần, đổi chế độ qua lại vẫn đúng theme; thấy rõ món nào đang dùng mặc định | Tắt công tắc đợt 3; Quiz vẫn đổi như cũ |
| **5. Cinema: ảnh rạp, vải, ghế, chibi, nhạc** | Nối ảnh theo bộ, kiểm kích thước và khung màn trước khi cho dùng; tải ảnh xong mới đổi | Video không lệch khung; thiếu ảnh thì cả bộ về cũ; đủ 50 ghế vẫn đạt mốc C-0916 | Bỏ nhóm ảnh Cinema khỏi gói hoặc tắt công tắc |
| **6. Link câu hỏi** | Theo câu trả lời 1. Với Google Sheet: dán link → xem trước thêm/sửa/xoá → xác nhận → vào hàng chờ duyệt | Link sai báo rõ; không tự duyệt câu nào; có sao lưu; khoá khi đang chơi; dùng lại bộ nhập Excel | Công tắc mặc định tắt; khôi phục bản sao lưu |
| **7. Bảng điều khiển gọn** | Người dùng duyệt mẫu hình → gom menu → màn Quiz → màn Cinema, mỗi bước một lần gộp | Đối chiếu đủ mọi dòng ở mục 4; thao tác khi live không quá 2 lần bấm; không tràn ở 900–1100 px | Giữ nút "Giao diện cũ" qua ít nhất một buổi live |

**Thứ tự nên làm:** 1 và 2 trước (thấy kết quả sớm, không đụng nhánh đang chờ) → 3 → 4 → 5. Đợt 6 độc lập, chen vào lúc nào cũng được. Đợt 7 làm sau ô kết nối TikTok và sửa bố cục 900–1100 px trong `PLAN-sau-live-2312.md` để khỏi sửa hai lần.

## 6. Rủi ro

| Rủi ro | Cách phòng |
|---|---|
| Đổi theme giữa buổi live làm chớp hình | Đợt 2 khoá trước khi nối thêm gì cho Cinema |
| Cinema nặng thêm: nhánh đang chờ còn vượt mốc C-0916 | Không thêm hiệu ứng; đo trước/sau từng đợt; nặng hơn thì không gộp |
| Ảnh rạp mới lệch khung màn hoặc lệch lớp đèn | Giao ảnh kèm khung mẫu; máy tự kiểm; đi theo bộ |
| Màu băng nhạt làm chữ khó đọc | Kiểm độ tương phản, soi ảnh phóng to trước khi duyệt |
| Chữ người dùng tự sửa trong Giao diện HUD thắng chữ theme (`apps/overlay/src/hudThemeTexts.ts`) | Khi chọn theme, dashboard đã hỏi có dùng chữ của theme không; giữ bước này |
| Mất gói theme vì không nằm trong git | Mỗi lần duyệt xong đóng gói sao lưu ở ổ E |
| Google Sheet không mở quyền, hoặc đáp án lộ qua link công khai | Chỉ nhận link Google; không lưu link vào nhật ký; vẫn cho nhập tệp Excel từ máy |
| Gom bảng điều khiển làm người vận hành tìm không ra nút | Có nút quay về giao diện cũ; tập trước một buổi thử |

## 7. Ba câu cần người dùng chốt

1. **"Đính link câu hỏi" là dán link Google Sheet để nạp cả bộ câu, hay gắn ảnh/video cho từng câu?**
   Khuyến nghị: link Google Sheet. Câu nạp vào luôn ở trạng thái chờ duyệt.
2. **Cinema đổi theo sự kiện tới mức nào trước?** (a) Màu, logo, chữ và nền chờ, giữ nguyên rạp; hay (b) vẽ lại cả rạp, ghế và khán giả ngay.
   Khuyến nghị: (a) trước, (b) sau. Mức (a) ít ảnh phải vẽ và ít rủi ro lệch khung màn.
3. **Có đồng ý gom bảng điều khiển còn 3 mục Điều khiển / Chuẩn bị / Cài đặt không?**
   Khuyến nghị: đồng ý. Không bỏ chức năng nào; mẫu hình được gửi duyệt trước khi viết code.
