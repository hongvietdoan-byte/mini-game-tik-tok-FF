# Kế hoạch gộp: hệ thống theme chuẩn cho Quiz và Cinema

Ngày 23/12/2026. Chỉ rà soát và lập kế hoạch, **chưa sửa dòng code nào**. Chờ người dùng duyệt.

**Yêu cầu của người dùng (23/12):** một hệ thống nhất quán, có chuẩn chi tiết như bộ Quiz; thay da mỗi sự kiện đơn giản, tách khỏi code, không lỗi giao diện và không ảnh hưởng code.

Bộ quy chuẩn chi tiết (mã ô, kích thước, màu, chữ, kiểm, quy trình): **[CHUAN-THEME.md](CHUAN-THEME.md)**. Tệp này nói vì sao và làm theo thứ tự nào.

**Bản ghim để làm theo từng bước, có hai lượt kiểm: [PLAN-THI-CONG-theme.md](PLAN-THI-CONG-theme.md).** Mục 5 dưới đây chỉ là tóm tắt.

- **[Đã kiểm]**: đọc thẳng code trên `main` (`cbfa41dd4`), tệp theme trên máy, hoặc tra graphify rồi đối chiếu bằng `git grep`.
- **[Suy đoán]**: chưa có bằng chứng trực tiếp.
- Chưa mở game để xem, chưa chạy test, vì máy đang dùng để đo hiệu năng. Mọi nhận xét "lên hình ra sao" còn phải chụp ảnh kiểm lại.
- Đồ thị graphify cũ hơn `main` vài commit, nên số dòng dưới đây lấy từ code thật.

## 1. Tóm tắt

1. **Quiz vẫn giao diện cũ vì Winterlands chưa được bấm chọn.** Gói ảnh đã có trên máy, nhưng cài đặt vẫn là `default`.
2. **Winterlands mới có ảnh và chữ, chưa có màu.** Cả 55 màu vẫn là tím/vàng cũ. Chọn ngay thì khung băng sẽ đi với chữ và viền màu cũ. Thực chất chỉ cần chọn 9 màu gốc, phần lớn mục còn lại là biến thể đậm nhạt.
3. **Cinema có sẵn "ổ cắm" theme nhưng chưa nối dây.** Gói theme khai được 8 màu và 5 ảnh Cinema; màn Cinema chỉ đọc 1 ảnh (nền chờ), mà màn chờ chính thức lại chưa dùng ảnh đó.
4. **Mở rộng chuẩn Quiz sang Cinema, không làm hệ thống thứ hai.** Quiz đã có 73 ô khung/biểu tượng/hiệu ứng được đánh mã, đo kích thước và kiểm tự động. Cinema sẽ dùng cùng cách, mã bắt đầu từ 101.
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
- [Người dùng đã chốt 23/12] Nghĩa là **dán link Google Sheet để nạp cả bộ câu hỏi**, không phải gắn ảnh/video cho từng câu.

### B. Cinema: phần nào đổi theo theme

| Thành phần | Theo theme? | Bằng chứng |
|---|---|---|
| Ảnh nền màn hình chờ | **Một phần**: chỉ màn dự phòng dùng; màn chờ chính dùng nền tối hoặc video nền | `CinemaStage.tsx:1207`, `:1231`, `:1550`; `cinema.css` `.cinema-idle-screen` |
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

### D. Hệ thống Quiz đang tốt ở đâu, hở ở đâu

**Giữ lại [Đã kiểm]**
- Mỗi ô có mã, kích thước, vùng giữ góc, vị trí theo cảnh (`slots.json`; `apps/overlay/src/theme-skins.ts`).
- Lệnh tạo, kiểm, đóng gói, nhập gói (`package.json:29-34`). Danh sách việc và sơ đồ cho người làm hình do máy sinh ra.
- Gói không được phép chứa CSS hay đổi vị trí khung.
- Test có sẵn so theme mặc định từng điểm ảnh trên màn Quiz (`tests/e2e/overlay.spec.ts:304`).

**Cần vá trước khi nhân rộng [Đã kiểm bằng đọc code]**

| Lỗ hổng | Hậu quả | Vá ở đợt |
|---|---|---|
| Server đọc lại thư mục theme mỗi lần trả theme (`theme-store.ts:371-373`) | Sửa hoặc xoá một tệp khi đang live có thể làm **cả gói** rơi về mặc định | 1 |
| Khoá đổi theme không biết Cinema đang chiếu | Đổi nhầm giữa buổi | 1 |
| Ở Cinema mà chưa mở phiên Quiz, `pushHudSnapshots()` dừng ngay (`app.ts:835`) | Đổi theme không tới màn hình live | 1 |
| Server quét lại mọi gói cho từng tấm ảnh gửi ra (`resolveFile`) | Đọc ổ đĩa thừa, dễ khựng trên HDD | 1 |
| Màu đổi ngay, khung chờ tải ảnh xong mới đổi (`theme.tsx:158-250`) | Có thể thấy màn nửa cũ nửa mới | 1 |
| Một tệp đã khai bị lỗi thì cả gói không dùng được | Đúng lúc kiểm, nhưng khi đang live thì phải giữ bản đã nạp | 1 |
| Không báo ô chưa làm, màu chưa đổi | Winterlands "hợp lệ" nhưng vẫn tím/vàng | 2 |
| Danh mục ô khai ở nhiều chỗ trong code | Thêm ô dễ sót chỗ | 2 |
| Bộ nạp có ngoại lệ riêng cho K02, K20, K33 (`theme.tsx`) | Ngoại lệ tăng dần theo từng sự kiện | 2 |
| Hai tài liệu cũ lệch nhau: `THEME.md` và bản nháp `THEME_PACK_SPEC.md` | Người mới đọc nhầm | 2 |

### E. Bản đồ bộ máy theme (graphify, đối chiếu với code)

Tra bằng `def`, `callers`, `importers`, `affected`, rồi tìm lại bằng `git grep` (graph dựng từ commit `889171821`; các tệp theme và Cinema không khác `main` lúc tra), vì graphify không thấy đủ các đường đi qua `packages/contracts/src/index.ts`, thư mục test và tài liệu.

```text
theme.ts (khuôn dữ liệu) ─► ThemeStore (server) ─► /api/theme ─► ThemeProvider ─► useTheme
                              ▲                                      ▲            ├─ Quiz: 7 tệp giao diện + main.tsx
        theme-cli, theme-archive                 THEME_SKIN_TARGETS             └─ Cinema: chỉ CinemaScreen
                                                 (73 ô, nằm trong app overlay)
                                                          ▲
                                                      theme-map
```

| Điểm nối | Sửa vào thì ảnh hưởng | Kết luận cho việc chuẩn hoá |
|---|---|---|
| `ThemeStore` | `buildApp`, lệnh kiểm, đóng gói, nhập gói, và các test dựng server | Điểm vào duy nhất phía server. Giữ, chỉ sửa bên trong |
| `ThemeProvider` | Chỉ `App()` | Điểm vào duy nhất phía màn hình. Thêm Cinema tại đây, không tạo bộ nạp thứ hai |
| `useTheme` | Quiz: nền, cờ, video, logo, ngai, chibi, chiến thắng, MC, âm thanh. Cinema: một chỗ (`CinemaStage.tsx:1207`) | Thấy rõ Cinema gần như chưa nối |
| `THEME_SKIN_TARGETS` | `theme.tsx`, `tools/theme-map.ts`, 2 tệp test | Danh mục đang nằm trong app overlay, công cụ phải với ngược vào app. Chuyển sang `packages/theme-core` |
| `packages/theme-core` | Không tệp nào dùng | Chỗ trống sẵn, dùng được ngay làm nơi chứa danh mục |
| `CINEMA_COPY` | Chỉ màn Cinema và test của nó | Nối chữ theo theme ít rủi ro |
| `cinemaSpriteSource`, `CINEMA_CHAIR_ASSET` | Chỉ phần xếp ghế Cinema | Một chỗ nối cho chibi, một chỗ cho ghế |

**Năm chỗ dính giữa da và máy, phải gỡ ở đợt 2 hoặc 3**

1. **Gói tự mang danh mục.** Server kiểm ảnh theo `slots.json` trong chính gói (`theme-store.ts:167-215`). Gói ghi sai kích thước thì ảnh sai vẫn được báo đúng; vùng giữ góc khi vẽ cũng lấy từ gói (`theme.tsx:182`). Sửa: danh mục trong code là chuẩn, `slots.json` chỉ là bản in ra cho người làm hình.
2. **Tên mục Cinema viết tay hai nơi.** `CINEMA_THEME_TOKEN_KEYS` và `CINEMA_THEME_ASSET_KEYS` khai ở `theme.ts:19-32`, nhưng màn hình lại chép tay vào `theme.tsx:52` và `:85`. Thêm mục mới mà quên một nơi thì mục đó bị bỏ qua không báo lỗi. Sửa: dùng chung một danh sách.
3. **Mã ô viết thẳng vào bộ nạp.** K02, K20, K33 có CSS riêng trong `theme.tsx:235-241`; K20 còn có luật riêng ở `arena.css:2744-2755`. Sửa: chuyển thành thuộc tính của ô trong danh mục.
4. **Màu ghi thẳng.** Đếm chỗ không đi qua biến: `cinema.css` 149, `Victory.tsx` 47 (đều là pháo giấy), `ArenaStage.tsx` 19. Quiz cũng còn sót, nên đợt 2 phải lập danh sách: chỗ nào nối màu theme, chỗ nào cố ý giữ.
5. **Đường dẫn ảnh ghi thẳng ở Cinema:** 12 trong `CinemaStage.tsx`, 3 trong `cinemaAudience.ts`, 2 trong `cinema.css`, 1 trong `CinemaFxLayer.tsx`. Sửa: lấy qua một hàm tra ô, ảnh cũ làm dự phòng.

**Dùng graphify khi thi công.** Trước mỗi lần sửa: `affected` cho ký hiệu sắp sửa. Trước và sau mỗi lần gộp: so lại `callers`/`importers`. Đạt khi chỉ còn một danh mục ô, một bộ nạp, và không tệp nào ngoài bộ nạp biết mã ô.

## 3. Hệ thống đích

```text
Người làm hình ──► GÓI SỰ KIỆN ──► BỘ KIỂM ──► DUYỆT ẢNH ──► NÚT CHỌN ──► Quiz
                  ảnh, màu, chữ    đỏ/vàng/xanh                    │        Cinema
                                                                  └─ khoá khi đang live
                        ▲
                  DANH MỤC Ô (một chỗ trong code)
                  mã, kích thước, vị trí, bộ, mặc định
```

- **Một gói** cho cả hai chế độ, **một danh mục ô**, **một bộ kiểm**, **một nút chọn**.
- Mã Quiz giữ nguyên. Cinema thêm 10 ô nền/logo, 9 ô khung, 1 ô ghế, 2 bộ chibi, 2 bài nhạc, 10 dòng chữ và 19 màu.
- Ba mức làm: cơ bản, đủ bộ, cao cấp. Sự kiện nhỏ không phải vẽ hết.
- Thiếu ô nào thì ô đó dùng mặc định; bộ ảnh rạp và bộ lụa thì đủ bộ mới dùng.
- `tools/cinema-theme.mjs` được thay bằng lệnh tạo gói chung.

Chi tiết từng ô: [CHUAN-THEME.md](CHUAN-THEME.md) mục 4 và 5.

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

Mỗi đợt gộp riêng được, có công tắc hoặc cách lùi riêng. Đợt 3 trở đi chỉ bắt đầu **sau khi** nhánh `coordinator/nhac-cho-binh-chon` vào `main`, vì nhánh đó đang sửa cùng `CinemaStage.tsx`, `cinema.css`, `cinemaText.ts` và `CinemaPage.tsx`.

| Đợt | Việc | Xong khi | Cách lùi |
|---|---|---|---|
| **0. Winterlands cho Quiz** | Chọn 9 màu băng, tính các màu còn lại vào `theme.json`; chụp 7 cảnh Quiz; người dùng duyệt rồi chọn. Không sửa code | Gói hợp lệ; chữ dễ đọc; khung không xê dịch; người dùng duyệt ảnh | Chọn lại Mặc định; giữ `theme.json` cũ |
| **1. Đổi theme an toàn** | Server khoá đổi khi đang chơi/chiếu/bình chọn; giữ bản đã nạp trong bộ nhớ; tải xong mới đổi một lần; sửa dòng "chưa triển khai" | Test: gọi thẳng server khi đang chiếu bị từ chối; làm hỏng gói đang dùng thì theme không rơi về mặc định; không có khung hình nửa cũ nửa mới | Hoàn tác commit; dữ liệu gói không đổi |
| **2. Danh mục và bộ kiểm chung** | Gom danh mục ô về một chỗ (`packages/theme-core` đang trống); gỡ các chỗ dính 1, 2, 3 ở mục 2.E; lập danh sách màu còn ghi thẳng; thêm mã Cinema; làm `theme:check`; theme thử màu chói ghi mã ô; gộp tài liệu cũ | Màn hình **không đổi điểm ảnh nào**; Winterlands bản cũ bị báo "chưa đổi màu"; gói cũ vẫn đọc được | Hoàn tác; lệnh cũ vẫn còn |
| **3. Cinema Mức 1** | Nối 19 màu, logo ngang, 10 dòng chữ, nền màn chờ | Mặc định khớp từng điểm ảnh ở 8 cảnh; theme thử không còn sót màu cũ; tải máy không tăng | Công tắc "Cinema theo theme", mặc định tắt |
| **4. Cinema Mức 2** | Bộ rạp, 9 ô khung | Video khớp lỗ màn chiếu; thiếu một tấm thì cả bộ về cũ; khung đúng ở cỡ nhỏ nhất và lớn nhất | Cùng công tắc; hoặc bỏ bộ khỏi gói |
| **5. Cinema Mức 3** | Ghế, chibi, hàng đầu, lụa, nhạc chờ | Đủ 50 ghế vẫn đạt mốc C-0916; chân và ghế không lệch | Như trên |
| **6. Trang Theme mới** | Xem trước cả hai chế độ; danh sách ô thiếu; nút **Dùng cho cả hai chế độ**, **Về mặc định** | Chọn một lần, đổi chế độ qua lại vẫn đúng; lý do khoá hiện rõ | Giữ trang cũ sau công tắc |
| **7. Nghiệm thu bằng sự kiện thật** | Làm Winterlands đủ hai chế độ theo đúng 8 bước quy trình | **Không sửa dòng code nào**; phải sửa thì quay lại bổ sung chuẩn | Về mặc định |
| **8. Link Google Sheet câu hỏi** | Dán link → xem trước thêm/sửa/xoá → xác nhận → hàng chờ duyệt | Link sai báo rõ; không tự duyệt câu nào; có sao lưu; khoá khi đang chơi | Công tắc mặc định tắt; khôi phục sao lưu |
| **9. Bảng điều khiển gọn** | Duyệt mẫu hình → gom menu → màn Quiz → màn Cinema | Đủ mọi dòng ở mục 4; thao tác khi live tối đa 2 lần bấm; không tràn ở 900–1100 px | Nút "Giao diện cũ" qua ít nhất một buổi live |

**Thứ tự:** 0 và 1 làm trước, song song được. Tiếp theo 2 → 3 → 4 → 5 → 6 → 7. Đợt 8 độc lập. Đợt 9 làm cuối, sau ô kết nối TikTok và bố cục 900–1100 px trong `PLAN-sau-live-2312.md`.

**Mốc dùng được sớm:** xong đợt 0 là Quiz có Winterlands. Xong đợt 3 là mỗi sự kiện đã đổi được màu, logo, chữ ở cả hai chế độ.

**Thước đo cuối cùng:** một người không biết code làm được sự kiện mới chỉ bằng thay ảnh, chọn 9 màu, gõ chữ và bấm chọn.

## 6. Rủi ro

| Rủi ro | Cách phòng |
|---|---|
| Đổi theme giữa buổi live làm chớp hình | Đợt 1 khoá trước khi nối thêm gì cho Cinema |
| Chuẩn quá nặng, sự kiện nhỏ không kịp làm | Ba mức; Mức 1 không cần vẽ khung |
| Bỏ màu ghi thẳng trong code làm lệch bản mặc định | So từng điểm ảnh 8 cảnh Cinema trước và sau mỗi lần gộp |
| Cinema nặng thêm: nhánh đang chờ còn vượt mốc C-0916 | Không thêm hiệu ứng; đo trước/sau từng đợt; nặng hơn thì không gộp |
| Ảnh rạp mới lệch khung màn hoặc lệch lớp đèn | Giao ảnh kèm khung mẫu; máy tự kiểm; đi theo bộ |
| Màu băng nhạt làm chữ khó đọc | Kiểm độ tương phản, soi ảnh phóng to trước khi duyệt |
| Chữ người dùng tự sửa trong Giao diện HUD thắng chữ theme (`apps/overlay/src/hudThemeTexts.ts`) | Khi chọn theme, dashboard đã hỏi có dùng chữ của theme không; giữ bước này |
| Mất gói theme vì không nằm trong git | Mỗi lần duyệt xong đóng gói sao lưu ở ổ E |
| Google Sheet không mở quyền, hoặc đáp án lộ qua link công khai | Chỉ nhận link Google; không lưu link vào nhật ký; vẫn cho nhập tệp Excel từ máy |
| Gom bảng điều khiển làm người vận hành tìm không ra nút | Có nút quay về giao diện cũ; tập trước một buổi thử |

## 7. Câu cần người dùng chốt (còn câu 3 và 4)

1. **"Đính link câu hỏi" là dán link Google Sheet để nạp cả bộ câu, hay gắn ảnh/video cho từng câu?**
   **ĐÃ CHỐT 23/12: link Google Sheet.** Câu nạp vào luôn ở trạng thái chờ duyệt.
2. **Cinema đổi theo sự kiện tới mức nào?**
   **ĐÃ RÕ 23/12:** người dùng muốn hệ thống đầy đủ như Quiz. Chuẩn phủ mọi ô, từng sự kiện tự chọn mức 1, 2 hoặc 3.
3. **Có đồng ý gom bảng điều khiển còn 3 mục Điều khiển / Chuẩn bị / Cài đặt không?**
   Khuyến nghị: đồng ý. Không bỏ chức năng nào; mẫu hình được gửi duyệt trước khi viết code.
4. **Có duyệt chuẩn và thứ tự này để bắt đầu đợt 0 và đợt 1 không?**
   Khuyến nghị: duyệt. Đợt 0 không sửa code, đợt 1 làm việc đổi theme an toàn hơn cho cả bản hiện tại.
