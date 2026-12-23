# Plan thi công theme chung Quiz + Cinema (bản ghim)

Bản 1, 24/12/2026. **Đây là bản duy nhất để cầm vào làm.** Kích thước và mã ô tra ở [CHUAN-THEME.md](CHUAN-THEME.md). Lý do và hiện trạng tra ở [PLAN-theme-chung-2-che-do.md](PLAN-theme-chung-2-che-do.md). Nếu ba tệp mâu thuẫn: dừng, sửa tài liệu trước, rồi mới làm tiếp.

Trạng thái: **chờ người dùng duyệt. Chưa bước nào được làm.**

## 0. Luật dùng plan

1. Làm **đúng thứ tự số**. Không bỏ bước, không gộp bước, không tự thêm việc ngoài bước.
2. Mỗi bước có hai lượt kiểm do **hai bên khác nhau**:
   - **Kiểm 1**: người làm tự chạy, dán kết quả thật vào báo cáo.
   - **Kiểm 2**: coordinator kiểm lại **từ đầu bằng cách khác**, không dựa vào báo cáo. Hai lượt lệch nhau thì bước chưa xong.
3. Chỉ đánh `[x]` khi đủ hai lượt. Ghi mã commit cạnh bước.
4. Thấy việc phát sinh: ghi vào mục 13, không làm luôn.
5. Số dòng code trong plan lấy tại `main` @ `515937a8d` (riêng phần Cinema lấy tại nhánh `coordinator/nhac-cho-binh-chon` @ `37c2e0ea9`). Trước khi sửa phải tìm lại theo **tên hàm**, không tin số dòng.
6. Không chạy test nặng, không đổi theme, không gộp `main` khi đang live hoặc có phần mềm nặng.

**Dừng ngay và báo người dùng khi:** ảnh mặc định bị đổi dù chỉ một điểm; khung xê dịch; tải máy tăng quá ngưỡng ở mục 11; phải sửa ngoài tệp đã ghi trong bước; test đang xanh thành đỏ.

**Ký hiệu người làm:** ND người dùng · CD coordinator · C1 Codex server · C2 Codex giao diện.

## 1. Bảng theo dõi

| Đợt | Bước | Điều kiện bắt đầu | Trạng thái |
|---|---|---|---|
| 0. Winterlands cho Quiz | 0.1 – 0.6 | Plan được duyệt | [ ] |
| 1. Đổi theme an toàn | 1.1 – 1.7 | Plan được duyệt | [ ] |
| 2. Danh mục và bộ kiểm chung | 2.1 – 2.11 | Đợt 1 đã gộp | [ ] |
| 3. Cinema Mức 1 | 3.1 – 3.8 | Đợt 2 đã gộp **và** nhánh `nhac-cho-binh-chon` đã vào `main` | [ ] |
| 4. Cinema Mức 2 | 4.1 – 4.6 | Đợt 3 đã gộp | [ ] |
| 5. Cinema Mức 3 | 5.1 – 5.6 | Đợt 4 đã gộp | [ ] |
| 6. Trang Theme mới | 6.1 – 6.6 | Đợt 3 đã gộp; mẫu hình được duyệt | [ ] |
| 7. Winterlands đủ hai chế độ | 7.1 – 7.5 | Đợt 5 và 6 đã gộp | [ ] |
| 8. Link Google Sheet | 8.1 – 8.6 | Plan được duyệt; độc lập | [ ] |
| 9. Bảng điều khiển gọn | 9.1 – 9.6 | Người dùng chốt 3 mục; đợt 6 đã gộp | [ ] |

## 2. Đợt 0: Winterlands cho Quiz

Không sửa code. Chỉ đụng `data/themes/winterlands/`, thư mục này không nằm trong git.

**Hiện trạng đã đo (so từng tệp với gói mặc định):** nền 5/5 mới, logo và cờ 9/9 mới. Khung 40/44 tệp mới, biểu tượng 17/21, hiệu ứng 9/12. **Còn 11 ô y hệt mặc định:** K18, K30, K32, K34, I05, I14, I15, I16, H01, H02, H03. Màu: 0/55 đã đổi.

### [ ] 0.1 Sao lưu gói — CD
- **Làm:** chép cả `data/themes/winterlands` sang ổ E, ngoài kho mã. Ghi số tệp và tổng dung lượng.
- **Kiểm 1:** số tệp hai bên bằng nhau.
- **Kiểm 2:** so mã băm 10 tệp bất kỳ, gồm `theme.json` và `slots.json`.
- **Xong khi:** khôi phục được bằng cách chép ngược lại.

### [ ] 0.2 Phân loại 11 ô còn giống mặc định — CD, ND
- **Làm:** với từng ô, xem ảnh và ghi một trong ba: *trống/ẩn nên không cần vẽ*, *giữ có chủ ý*, *cần vẽ*. H01–H03 mặc định đang ẩn, nhiều khả năng thuộc loại đầu.
- **Kiểm 1:** mở từng ảnh, xem có điểm ảnh nhìn thấy được không.
- **Kiểm 2:** đối chiếu với `SO-DO.png` và ảnh chụp cảnh có ô đó.
- **Xong khi:** đủ 11 dòng. Có ô "cần vẽ" thì gửi người dùng danh sách, và dừng tới khi có ảnh hoặc người dùng cho phép giữ.

### [ ] 0.3 Chốt 9 màu gốc — ND
- **Làm:** gửi người dùng bảng màu ở Phụ lục A kèm ảnh ghép hai cảnh: câu hỏi và bảng xếp hạng.
- **Kiểm 1:** mọi cặp chữ/nền ở Phụ lục A đạt tương phản.
- **Kiểm 2:** xem ảnh thu nhỏ bằng điện thoại, đọc được tên và điểm.
- **Xong khi:** người dùng trả lời đồng ý. Đổi màu nào thì tính lại Phụ lục A.

### [ ] 0.4 Ghi màu vào gói — CD
- **Tệp:** `data/themes/winterlands/theme.json`, chỉ khối `tokens`.
- **Làm:** thay 9 màu gốc và 31 mục tính ra theo Phụ lục A. Giữ nguyên 15 mục còn lại.
- **Kiểm 1:** `pnpm theme:validate data/themes/winterlands` báo hợp lệ.
- **Kiểm 2:** so `theme.json` với bản sao lưu: đúng 40 giá trị trong `tokens` đổi, không khối nào khác đổi.
- **Xong khi:** đủ hai điều trên.

### [ ] 0.5 Chụp 7 cảnh Quiz — CD
- **Làm:** chạy `tests/e2e/c0719-winterlands-spacing.spec.ts` với `QUIZ_C0719_THEME_DIR` trỏ gói Winterlands và `QUIZ_C0719_SCREENSHOT_DIR` ở ổ E. Bổ sung ảnh cho cảnh nào spec chưa chụp, đủ 7 cảnh ở CHUAN-THEME mục 9.
- **Kiểm 1:** spec đạt; đủ 7 ảnh.
- **Kiểm 2:** CD phóng to từng ảnh: tên dài, câu hỏi dài, điểm số, viền khung, chữ trên nền sáng. Dò còn màu tím cũ ở đâu.
- **Xong khi:** không còn chữ khó đọc. Màu cũ còn sót do ghi thẳng trong code thì ghi vào danh sách của bước 2.9, không sửa ở đây.

### [ ] 0.6 Duyệt và chọn — ND
- **Làm:** gửi 7 ảnh. Người dùng đồng ý thì bấm chọn Winterlands ở trang Theme khi **không live**.
- **Chú ý:** trước khi có bước 1.4, chọn xong phải tải lại trang overlay. Trước khi có bước 1.2, tự kiểm chắc không có video đang chiếu.
- **Kiểm 1:** màn Quiz đổi sang Winterlands.
- **Kiểm 2:** khởi động lại game, theme vẫn là Winterlands; bấm về Mặc định rồi chọn lại, đều đúng.
- **Lùi:** chọn Mặc định, hoặc chép lại bản ở bước 0.1.

## 3. Đợt 1: Đổi theme an toàn

Năm lỗi cần vá, đều đã thấy trong code:

| Lỗi | Chỗ |
|---|---|
| Đang chiếu MV vẫn đổi được theme | `PUT /api/admin/themes/active` trong `apps/server/src/app.ts` không kiểm trạng thái |
| Quét lại **mọi gói** mỗi lần trả theme và mỗi lần gửi một tấm ảnh | `scan()` trong `resolveActive()` và `resolveFile()`, `theme-store.ts` |
| Một tệp hỏng giữa buổi làm cả theme rơi về mặc định | cùng nguyên nhân trên |
| Màu đổi trước, khung đổi sau | `ThemeProvider` trong `apps/overlay/src/theme.tsx` |
| **Ở Cinema mà chưa mở phiên Quiz, đổi theme không tới màn hình** | `pushHudSnapshots()` dừng ngay khi chưa có phiên (`if (!rt) return`) |

### [ ] 1.1 Viết test đỏ cho năm lỗi — C1
- **Tệp:** `apps/server/src/theme-store.test.ts`, test tích hợp server, test mới cho `theme.tsx`.
- **Làm:** mỗi lỗi một test, chạy trên code cũ phải **đỏ**.
- **Kiểm 1:** dán kết quả 5 test đỏ. **Kiểm 2:** CD đọc từng test, xác nhận đỏ vì đúng lỗi chứ không vì viết sai.

### [ ] 1.2 Khoá đổi theme ở server — C1
- **Tệp:** `apps/server/src/app.ts`; kiểu trả về trong `apps/dashboard/src/api/client.ts`.
- **Làm:** thêm một hàm `themeChangeLockReason()` trả về câu tiếng Việt hoặc `null`:

| Điều kiện | Khoá? |
|---|---|
| Quiz không ở `IDLE` hoặc `LOBBY` | Có |
| Đang ở Cinema, video `LOADING`, `PLAYING` hoặc `PAUSED` | Có |
| Đang ở Cinema, bình chọn `OPEN` hoặc `RESULT` | Có |
| Còn lại, kể cả đã nối TikTok nhưng chưa chiếu | Không |

  Dùng cho `PUT …/themes/active` và `POST …/themes/reload`: trả mã 409, `THEME_LOCKED`, kèm lý do. `GET /api/admin/themes` trả thêm `lockReason`. Lưu danh hiệu giữ hành vi cũ.
- **Kiểm 1:** test từng dòng trong bảng. **Kiểm 2:** gọi thẳng đường dẫn API, không qua bảng điều khiển, khi video giả lập đang chiếu.
- **Xong khi:** bị từ chối và theme không đổi.

### [ ] 1.3 Giữ bản đã nạp trong bộ nhớ — C1
- **Tệp:** `apps/server/src/theme-store.ts`.
- **Làm:** nạp gói đang chọn vào bộ nhớ khi khởi động, khi chọn và khi bấm tải lại. `resolveActive()`, `resolve()`, `resolveFile()` đọc từ bộ nhớ, **không gọi `scan()`**. `list()`, `setActive()`, `reload()` vẫn quét. `saveAchievements()` ghi xong thì cập nhật bản trong bộ nhớ.
- **Giới hạn đã chốt:** không chép ảnh sang chỗ khác, để đơn giản và không tốn ổ. Xoá một ảnh khi đang live thì **chỉ ô đó** về mặc định.
- **Kiểm 1:** làm hỏng `theme.json` sau khi nạp, `/api/theme` vẫn trả gói cũ; xoá một ảnh, các ảnh khác vẫn trả đúng; đếm `scan()` bằng 0 khi gửi 100 ảnh. **Kiểm 2:** khởi động lại với gói hỏng: dùng mặc định và trang Theme báo lỗi. Test cũ "không áp dụng theme bị sửa thành hỏng" vẫn xanh.

### [ ] 1.4 Báo đổi theme khi chưa có phiên Quiz — C1, C2
- **Tệp:** `packages/contracts/src/index.ts` (`WsPayloads['app-state']`), `apps/server/src/app.ts` (`appStatePayload`), `apps/overlay/src/main.tsx` (chỗ dựng `ThemeProvider`).
- **Làm:** thêm trường tuỳ chọn `themeVersion` vào `app-state`; sau khi đổi hoặc tải lại theme thì gọi thêm `pushAppState()`. Màn hình lấy số lớn hơn giữa hai nguồn.
- **Kiểm 1:** server ở Cinema, chưa có phiên, đổi theme, màn hình nhận phiên bản mới. **Kiểm 2:** lặp lại khi có phiên Quiz: không nạp hai lần.

### [ ] 1.5 Tải xong mới đổi một lần — C2
- **Tệp:** `apps/overlay/src/theme.tsx`.
- **Làm:** tách thành *chuẩn bị* (tải ảnh khung, ảnh nền, logo, font; dựng CSS) và *áp dụng* (màu, khung, ảnh, chữ trong cùng một lượt vẽ). Ảnh nào quá 8 giây hoặc lỗi thì ô đó về mặc định. Yêu cầu mới tới thì bỏ yêu cầu cũ. Ghi mã ô lỗi vào `data-theme-missing`.
- **Kiểm 1:** làm chậm một ảnh 3 giây: trong 3 giây đó mọi thứ còn theme cũ, sau đó đổi cùng lúc. **Kiểm 2:** quay khung hình lúc đổi, không khung nào lẫn hai theme; chọn A rồi B thật nhanh, kết quả là B.

### [ ] 1.6 Trang Theme nói đúng sự thật — C2
- **Tệp:** `apps/dashboard/src/themeManagement.ts`, `ThemePage.tsx`; dòng "Theme Pack chưa triển khai" ở mục kiểm tra kết nối trong `apps/server/src/app.ts`.
- **Làm:** nút chọn dùng `lockReason` của server; dòng kiểm tra kết nối đổi thành tên theme đang dùng và có hợp lệ hay không.
- **Kiểm 1:** `themeManagement.test.ts` và `theme-dashboard.spec.ts` xanh. **Kiểm 2:** CD xem ảnh chụp trang ở hai trạng thái khoá và mở.

### [ ] 1.7 Cổng gộp đợt 1 — CD, ND
- **Kiểm 1:** người làm đi hết danh sách mục 11 và dán kết quả. **Kiểm 2:** CD tự chạy lại phần so ảnh và một nửa số test, chọn ngẫu nhiên.
- Thêm: theme mặc định khớp từng điểm ảnh ở Quiz (`overlay.spec.ts`, test C-0397) và Cinema.
- **Lùi:** hoàn tác commit gộp; dữ liệu gói không bị đổi.

## 4. Đợt 2: Danh mục và bộ kiểm chung

Kết quả nhìn thấy của đợt này phải là **không có gì thay đổi trên màn hình**, trừ các chỗ màu Quiz được duyệt nối ở bước 2.9. Đợt 1 và 2 không đụng tệp nào của nhánh `nhac-cho-binh-chon`, nên làm được trong lúc chờ nhánh đó.

### [ ] 2.1 Chụp mốc trước khi dọn — CD
- **Làm:** lưu ở ổ E: ảnh mặc định 7 cảnh Quiz và 8 cảnh Cinema; ảnh Winterlands 7 cảnh Quiz; CSS mà `ThemeProvider` sinh ra cho Winterlands.
- **Kiểm 1:** chụp hai lần liền, hai lần giống nhau. **Kiểm 2:** cố ý đổi một màu, bộ so phải báo khác.

### [ ] 2.2 Chuyển danh mục về `packages/theme-core` — C2
- **Tệp:** `packages/theme-core/src/` (đang là tệp trống); `apps/overlay/src/theme-skins.ts` chỉ còn xuất lại; `tools/theme-map.ts` đổi nguồn; `package.json` của overlay và gốc.
- **Làm:** chuyển 73 ô (K 40, I 21, H 12). Gộp thêm kích thước, vùng giữ góc, vị trí từ `data/themes/default/slots.json` vào code, vì tệp đó không nằm trong git. Mỗi ô có thêm: chế độ, mức, thuộc bộ nào.
- **Kiểm 1:** đủ 73 mã, không trùng; CSS sinh ra giống hệt bước 2.1. **Kiểm 2:** graphify `importers`: không công cụ nào còn đọc danh mục từ app overlay.
- **Chú ý:** thêm liên kết `@quiz/theme-core` thì sau khi gộp phải kiểm lại liên kết ở checkout chính và chạy thử bản đóng gói.

### [ ] 2.3 Khai các ô Cinema — C1
- **Tệp:** `packages/contracts/src/theme.ts`, `packages/theme-core/src/`.
- **Làm:** thêm vào danh mục đúng các mã ở CHUAN-THEME mục 5.2–5.5 và 19 màu ở mục 4.2. Thêm cảnh `CINEMA_IDLE`, `CINEMA_PLAYING`, `CINEMA_POLL`, `CINEMA_POLL_COMPACT`, `CINEMA_RESULT`, `CINEMA_ENDED`. Thêm trường tuỳ chọn `palette` và `cinemaTexts`. Tên khoá theo Phụ lục C và D. Giữ `schemaVersion: 1`.
- **Kiểm 1:** `default`, `winterlands` và các gói trong `fixtures/themes` vẫn hợp lệ. **Kiểm 2:** đếm mã trong code khớp từng dòng với CHUAN-THEME, không thiếu không thừa.

### [ ] 2.4 Bỏ danh sách chép tay — C2
- **Tệp:** `apps/overlay/src/theme.tsx`, hai biểu thức liệt kê tên mục Cinema trong `parseResolvedTheme`.
- **Làm:** dùng thẳng `CINEMA_THEME_TOKEN_KEYS` và `CINEMA_THEME_ASSET_KEYS`.
- **Kiểm 1:** test đi qua **mọi** khoá, khoá nào cũng tới được màn hình. **Kiểm 2:** `git grep` không còn danh sách tên viết tay.

### [ ] 2.5 Gỡ ngoại lệ K02, K20, K33 — C2
- **Tệp:** `theme.tsx` (`contentLayout`, `data-theme-k20-loaded`), `apps/overlay/src/v3/arena.css` (các luật có `data-theme-k20-loaded`).
- **Làm:** chuyển thành thuộc tính của ô trong danh mục; bộ nạp không còn so mã ô.
- **Kiểm 1:** `c0719-winterlands-spacing.spec.ts` xanh. **Kiểm 2:** so ảnh Winterlands với bước 2.1, khớp từng điểm ảnh; `git grep "=== 'K"` trong bộ nạp không còn kết quả.

### [ ] 2.6 Server kiểm theo danh mục trong code — C1
- **Tệp:** `theme-store.ts` (`inspectTheme`), `theme.tsx` (chỗ lấy `nineSlice`).
- **Làm:** kích thước, trong suốt và vùng giữ góc lấy từ danh mục. `slots.json` trong gói khác danh mục thì báo lỗi, nêu mã ô.
- **Kiểm 1:** gói thử có `slots.json` khai sai kích thước K05 phải bị từ chối. **Kiểm 2:** `default` và `winterlands` vẫn hợp lệ.

### [ ] 2.7 Tự tính màu từ 9 màu gốc — C1
- **Tệp:** `packages/theme-core/src/`, `resolveTheme` trong `theme-store.ts`.
- **Làm:** có `palette` thì tính 31 mục Quiz và 19 mục Cinema theo công thức Phụ lục A. Giá trị ghi tay trong `tokens` thắng, **trừ khi** nó bằng đúng giá trị mặc định. Nếu không có luật này, gói tạo bằng `theme:new` (chép đủ 55 màu cũ) sẽ đè mất 9 màu mới.
- **Kiểm 1:** 9 màu Winterlands tính ra đúng 31 giá trị Phụ lục A. **Kiểm 2:** gói không có `palette` cho kết quả y như trước.

### [ ] 2.8 Lệnh `theme:check` — C1
- **Tệp:** `tools/theme-cli.ts`, `package.json`, `packages/theme-core/src/`.
- **Làm:** theo CHUAN-THEME mục 7. Bộ luật nằm trong `theme-core` để trang Theme dùng lại. So ảnh với gói mặc định để báo ô chưa vẽ.
- **Kiểm 1:** bản Winterlands sao lưu ở 0.1 phải ra **đúng 11 ô** đã liệt kê ở đợt 0 và cảnh báo màu chưa đổi. **Kiểm 2:** mười gói hỏng có chủ ý, mỗi gói một lỗi, đều bị bắt đúng mã ô.

### [ ] 2.9 Theme thử màu chói và chốt màu ghi thẳng — C2
- **Làm:** (a) công cụ sinh gói thử: màu chói, mỗi ảnh in mã ô, sinh ra lúc chạy test, không đưa ảnh vào git. (b) Lập danh sách màu ghi thẳng của Quiz: `Victory.tsx` 47, `ArenaStage.tsx` 19, `arena.css` 6, `AudioFxLayer.tsx` 3; mỗi chỗ ghi *nối* hay *giữ, vì sao*. (c) Test đếm: số màu ghi thẳng chỉ được giảm, không được tăng.
- **Kiểm 1:** chụp Quiz với gói thử, liệt kê vùng không đổi màu. **Kiểm 2:** thêm thử một màu ghi thẳng, test phải đỏ.
- **Xong khi:** người dùng xem danh sách *nối*. Việc nối làm ngay trong bước này, giá trị cũ làm dự phòng.

### [ ] 2.10 `theme:new` và `theme:map` cho cả hai chế độ — C1, C2
- **Tệp:** `tools/theme-cli.ts`, `tools/theme-map.ts`, `tools/theme-archive.ts` (nhận đủ thư mục và mã 3 chữ số khi đóng gói); bỏ `tools/cinema-theme.mjs` sau khi đã chuyển hết phần dùng được.
- **Làm:** gói mới có khối `palette`; ô chưa làm **không** được khai là đã có; `CAN-CHUAN-BI.md` và `SO-DO.png` gồm cả Cinema, chia theo mức 1/2/3.
- **Kiểm 1:** tạo gói `thu-nghiem`, kiểm, đóng gói, nhập lại ở thư mục khác, kiểm lại. **Kiểm 2:** một người chưa đọc code chỉ dùng `CAN-CHUAN-BI.md` để thay đúng logo.

### [ ] 2.11 Tài liệu và cổng gộp — CD
- **Làm:** thêm phần chọn và lùi theme vào `docs/HUONG_DAN_LIVE.md`; viết lại `docs/THEME.md` theo CHUAN-THEME; đánh dấu `docs/THEME_PACK_SPEC.md` hết hiệu lực; sửa dòng nhắc tới nó trong `README.md`.
- **Kiểm 1:** người làm đi hết danh sách mục 11 và dán kết quả. **Kiểm 2:** CD tự chạy lại phần so ảnh và một nửa số test, chọn ngẫu nhiên.
- Thêm: ảnh mặc định và Winterlands khớp từng điểm ảnh với bước 2.1, trừ đúng các chỗ được duyệt nối màu ở 2.9.

## 5. Đợt 3: Cinema Mức 1 (màu, logo, chữ, nền chờ)

### [ ] 3.1 Dựng lại mốc sau khi nhánh Cinema vào `main` — CD
- **Làm:** chạy lại bộ liệt kê màu trên `cinema.css` mới, so với Phụ lục B, sửa bảng cho khớp. Chụp 8 cảnh Cinema mặc định, đo mốc tải máy.
- **Kiểm 1:** số giá trị màu trong tệp bằng tổng trong Phụ lục B. **Kiểm 2:** tìm thêm màu trong các tệp `.tsx` của Cinema. Hiện có một chỗ ở `CinemaFxLayer.tsx` (hạt lấp lánh `#fff6dc`): nối vào `cinema.lighting`. Năm màu trong `ledShow.ts` giữ nguyên.

### [ ] 3.2 Nối màu — C2
- **Tệp:** `apps/overlay/src/cinema/cinema.css`, `CinemaFxLayer.tsx`, `theme.tsx`.
- **Làm:** theo từng dòng Phụ lục B. Mẫu viết bắt buộc:

```css
/* đặc */      color: var(--cinema-gold, #f0c86e);
/* có độ mờ */ box-shadow: 0 0 24px var(--cinema-lighting-a78, rgba(255, 170, 60, .78));
```

  Bộ nạp tính sẵn các biến có đuôi độ mờ và chỉ đặt chúng khi theme có màu đó. Nhờ giá trị cũ luôn đứng làm dự phòng, theme mặc định không thể lệch.
- **Thứ tự:** nền và sàn → khung và chữ → ánh sáng → thanh và bảng tên. Mỗi nhóm một commit.
- **Kiểm 1:** sau mỗi nhóm, 8 cảnh mặc định khớp từng điểm ảnh. **Kiểm 2:** bật gói thử màu chói: mọi chỗ ghi *nối* đổi màu, mọi chỗ ghi *GIỮ* không đổi.

### [ ] 3.3 Công tắc — C1
- **Tệp:** `apps/server/src/app.ts` (`/api/theme`), `theme-store.ts`.
- **Làm:** biến môi trường `QUIZ_CINEMA_THEME=1` mới bật. Tắt thì server **không gửi** phần Cinema (`cinemaTokens`, `cinemaAssets`, `cinemaTexts`, K101 trở lên, màu Cinema tính từ `palette`), trừ `cinema.waitingBackground` đang chạy từ trước. Màn hình không cần biết công tắc.
- **Bật khi live:** chỉ thêm biến vào `CHAY_GAME_CINEMA.cmd` sau khi người dùng duyệt ở 3.7. Bước 6.5 thay bằng nút bấm.
- **Kiểm 1:** tắt công tắc, chọn gói thử, 8 cảnh Cinema giống mặc định. **Kiểm 2:** bật rồi tắt, khởi động lại, trở về như cũ.

### [ ] 3.4 Logo ngang L101 — C2
- **Tệp:** `CinemaStage.tsx` (`CINEMA_LOGO_ASSET` và `--cinema-logo-mask`), `CinemaFxLayer.tsx` (`--cinema-logo-mask`).
- **Làm:** cả ba chỗ lấy từ một hàm: L101, không có thì L01 thu vừa ô 420×121, không có nữa thì ảnh cũ. Vệt sáng logo phải dùng đúng ảnh đang hiện.
- **Kiểm 1:** ba trường hợp trên đều đúng, ô logo không đổi kích thước. **Kiểm 2:** phóng to lúc vệt sáng chạy, sáng đúng theo hình logo mới.

### [ ] 3.5 Mười dòng chữ và font tiêu đề — C2
- **Tệp:** `cinemaText.ts`, `CinemaStage.tsx`. Vị trí từng dòng ở Phụ lục D.
- **Làm:** lấy chữ theme, thiếu thì dùng `CINEMA_COPY`. Vẫn đi qua `normalizeCinemaText`. Chữ dài thì co theo cách đang có, không xuống dòng làm vỡ khung.
- **Font:** chỉ tiêu đề T101, T102, T104, T107 dùng font tiêu đề của theme, qua biến riêng `--cinema-font-display` để công tắc 3.3 chặn được. Tên người, câu hỏi và lời MC giữ Segoe UI, vì game đang đo bề ngang chữ theo đúng font này. Hàm đo tiêu đề phải đo bằng font đang hiện.
- **Kiểm 1:** chữ dài đúng giới hạn và chữ dài gấp đôi, đo hộp không đổi. **Kiểm 2:** câu có luật chơi (số tim, cách bình chọn) không đổi được từ theme.

### [ ] 3.6 Nền màn chờ N109 — C2
- **Tệp:** `CinemaStage.tsx` (nhánh `IDLE`, `.cinema-idle-screen`), `cinema.css`.
- **Làm:** thứ tự ưu tiên: video nền người dùng chọn → N109 → màu `cinema.screen`. Có N109 thì phủ lớp tối 45% để chữ dễ đọc.
- **Kiểm 1:** đủ ba trường hợp. **Kiểm 2:** chữ màn chờ vẫn đạt tương phản trên ảnh sáng nhất.

### [ ] 3.7 Màu Winterlands cho Cinema — CD, ND
- **Làm:** ghi 9 màu đã duyệt vào khối `palette` của Winterlands (bước 0.4 mới ghi vào `tokens`), tính 19 màu Cinema, chụp 8 cảnh, gửi người dùng. Nêu rõ: rạp vẫn tông vàng ấm cho tới đợt 4.
- **Kiểm 1:** 19 giá trị khớp bảng ở Phụ lục A. **Kiểm 2:** CD phóng to 8 ảnh, chữ vẫn rõ trên rạp vàng ấm.
- **Xong khi:** người dùng chọn *dùng luôn* hoặc *chờ có bộ rạp*.

### [ ] 3.8 Cổng gộp đợt 3 — CD, ND
- **Kiểm 1:** người làm đi hết danh sách mục 11 và dán kết quả. **Kiểm 2:** CD tự chạy lại phần so ảnh và một nửa số test, chọn ngẫu nhiên.
- Công tắc mặc định **tắt**.

## 6. Đợt 4: Cinema Mức 2 (bộ rạp, khung)

### [ ] 4.1 Bản mẫu cho người vẽ rạp — CD
- **Làm:** xuất tấm hướng dẫn 2160×3840: lỗ màn chiếu, ô logo, vùng ghế, vị trí từng bóng đèn đang có hiệu ứng. Bổ sung vào CHUAN-THEME mục 5.2: **đèn phải giữ đúng chỗ**, vì điểm lấp lánh và vệt sáng nằm cố định trong game.
- **Kiểm 1:** chồng tấm mẫu lên `master-hall-fit-2160.png`, lỗ màn chiếu khớp. **Kiểm 2:** chồng lên ảnh chụp game đang chạy.

### [ ] 4.2 Nối bộ rạp N101–N106 — C2
- **Tệp:** `CinemaStage.tsx` (các hằng ảnh nền, đèn, `CINEMA_FRAME_SWEEP_MASK_ASSET`), `theme.tsx`.
- **Làm:** đủ sáu tấm tải xong mới đổi cả bộ; thiếu một tấm thì dùng cả bộ cũ. Không giữ hai bộ cùng lúc trong bộ nhớ sau khi đổi.
- **Kiểm 1:** bỏ lần lượt từng tấm, sáu lần đều về bộ cũ. **Kiểm 2:** video khớp lỗ màn chiếu, phóng to bốn góc; đo bộ nhớ trước, sau và sau khi đổi năm lần.

### [ ] 4.3 Kiểm lỗ màn chiếu tự động — C1
- **Tệp:** luật trong `theme-core`, `tools/theme-cli.ts`.
- **Làm:** ghép khung mẫu vào N101 và so viền lỗ, sai quá 2 px ở tệp gốc thì ĐỎ.
- **Kiểm 1:** ảnh rạp hiện tại đạt. **Kiểm 2:** dịch ảnh 6 px, phải bị bắt.

### [ ] 4.4 Ghép thử vùng giữ góc K101–K109 — CD, ND
- **Làm:** ghép khung mẫu ở cỡ nhỏ nhất và lớn nhất cho từng ô, chỉnh số ở CHUAN-THEME mục 5.3, ghi vào danh mục.
- **Kiểm 1:** góc không méo ở cỡ nhỏ nhất và lớn nhất. **Kiểm 2:** CD phóng to bốn góc từng ô.
- **Xong khi:** người dùng duyệt ảnh ghép. Trước bước này các số đó chỉ là đề xuất.

### [ ] 4.5 Nối K101–K109 — C2
- **Tệp:** danh mục trong `theme-core`; `theme.tsx` chỉ dùng cơ chế khung sẵn có, không thêm nhánh riêng.
- **Làm:** từng ô một theo thứ tự K101 → K109, kèm trạng thái *dẫn đầu*, *hạng 1*, *VIP*, *hạng đầu*.
- **Kiểm 1:** bình chọn 2, 4, 6 lựa chọn; bảng tên ngắn và dài; hộp không đổi. **Kiểm 2:** đo riêng K109 với 50 bảng tên. Vượt ngưỡng mục 11 thì K109 chỉ đổi bằng màu và ghi lại trong chuẩn.

### [ ] 4.6 Cổng gộp đợt 4 — CD, ND
- **Kiểm 1:** người làm đi hết danh sách mục 11 và dán kết quả. **Kiểm 2:** CD tự chạy lại phần so ảnh và một nửa số test, chọn ngẫu nhiên.

## 7. Đợt 5: Cinema Mức 3

| Bước | Ô | Tệp | Kiểm riêng |
|---|---|---|---|
| [ ] 5.1 Lưng ghế — C2 | I101 | `cinemaAudience.ts` (`CINEMA_CHAIR_ASSET`), `cinema.css` (mặt nạ bóng đầu, dùng cùng ảnh ghế, 2 chỗ) | Bóng đầu theo đúng hình ghế mới; 50 ghế không lệch chân |
| [ ] 5.2 Chibi sau lưng — C1, C2 | V101 | `cinemaAudience.ts` (`cinemaSpriteSource`), `character-enrichment.ts` | Thiếu nhân vật nào thì riêng nhân vật đó dùng ảnh cũ; chiều cao và điểm chân đúng |
| [ ] 5.3 Hàng ghế đầu — C2 | V102 | `cinemaAudience.ts` (`CINEMA_FRONT_ROW_ASSET_ROOT`) | Đủ 12 tệp mới đổi |
| [ ] 5.4 Vải lụa — C2 | N107, N108 | `CinemaStage.tsx` (`CINEMA_SILK_ASSET`, `CINEMA_SILK_SWEEP_MASK_ASSET`) | Đủ hai tấm mới đổi. Gỡ hai ảnh sáng lụa đang tắt chỉ khi người dùng đồng ý |
| [ ] 5.5 Nhạc chờ — C1, C2 | A101, A102 | `CinemaAudioLayer.tsx`, `cinemaMusicPreview.ts` | Nghe thử ở bảng điều khiển trùng với live; nhạc dừng và chạy lại như cũ |
| [ ] 5.6 Cổng gộp — CD, ND | | | Mục 11, thêm C-0916 đo xen kẽ bốn cặp |

Mỗi bước vẫn đủ hai lượt: **Kiểm 1** là theme mặc định khớp từng điểm ảnh cộng cột kiểm riêng; **Kiểm 2** là CD phóng to ảnh gói thử và chạy lại trường hợp thiếu tệp.

## 8. Đợt 6: Trang Theme mới

### [ ] 6.1 Mẫu hình — CD, ND
- **Làm:** ảnh mẫu 1920×1080 và 1000×700, dựng từ thành phần thật: danh sách gói, hai ô xem trước Quiz và Cinema, danh sách ô thiếu, nút **Dùng cho cả hai chế độ**, **Về mặc định**, dòng lý do khoá.
- **Kiểm 1:** đủ mọi chức năng của trang cũ, kể cả sửa danh hiệu. **Kiểm 2:** CD phóng to ở 1000×700, không chữ nào bị cắt.
- **Xong khi:** người dùng duyệt. Chưa duyệt thì không viết code.

### [ ] 6.2 API báo cáo gói — C1
- **Làm:** `GET /api/admin/themes/:themeId/check` trả kết quả của bước 2.8. Chỉ chạy khi mở trang hoặc bấm kiểm, không chạy khi đang khoá.
- **Kiểm 1:** kết quả trùng lệnh `theme:check`. **Kiểm 2:** gọi khi video đang chiếu, bị từ chối và không đọc ổ đĩa.

### [ ] 6.3 Dựng trang — C2
- **Tệp:** `ThemePage.tsx`, `themeManagement.ts`.
- **Kiểm 1:** `theme-dashboard.spec.ts` xanh; gói ĐỎ không bấm được. **Kiểm 2:** so ảnh chụp với mẫu đã duyệt; không tràn ở 900–1100 px.

### [ ] 6.4 Báo ảnh lỗi trên màn live — C1, C2
- **Tệp:** `ClientAckSchema` trong `packages/contracts/src/index.ts`, `apps/server/src/app.ts`, `ThemePage.tsx`.
- **Làm:** thêm trường tuỳ chọn `themeMissing` vào phản hồi `ACK` mà overlay đang gửi; server chỉ nhận từ overlay chính (`role: program`); trang Theme và mục kiểm trước giờ live hiện mã ô.
- **Kiểm 1:** xoá một ảnh, trang báo đúng mã. **Kiểm 2:** mở thêm cửa sổ xem trước, cảnh báo không bị lẫn.

### [ ] 6.5 Nút "Cinema theo theme" — C1, C2
- **Làm:** đưa công tắc 3.3 lên trang Theme, mặc định tắt, cùng luật khoá 1.2. Biến môi trường đặt bằng `0` thì luôn tắt.
- **Kiểm 1:** bật, tắt, khởi động lại. **Kiểm 2:** đang chiếu thì không đổi được.

### [ ] 6.6 Cổng gộp đợt 6 — CD, ND
- **Kiểm 1:** người làm đi hết danh sách mục 11 và dán kết quả. **Kiểm 2:** CD tự chạy lại phần so ảnh và một nửa số test, chọn ngẫu nhiên.
- Trang cũ giữ lại sau công tắc qua ít nhất một buổi live.

## 9. Đợt 7: Nghiệm thu bằng Winterlands thật

- [ ] **7.1** ND, CD: điền phiếu sự kiện (Phụ lục E), chọn mức.
- [ ] **7.2** ND: ảnh theo `CAN-CHUAN-BI.md`. CD kiểm từng đợt ảnh bằng `theme:check`.
- [ ] **7.3** CD: chụp 7 cảnh Quiz và 8 cảnh Cinema với tên dài, câu dài. Kiểm 1: hộp khung khớp mặc định. Kiểm 2: phóng to từng ảnh.
- [ ] **7.4** ND: duyệt ảnh, bấm chọn, đổi qua lại hai chế độ ba lần.
- [ ] **7.5** CD: chạy thử một buổi giả lập đủ hai chế độ, rồi lùi về Mặc định và chọn lại.

**Đạt khi:** từ 7.1 đến 7.5 **không có commit nào sửa code**. Phải sửa code nghĩa là chuẩn thiếu: bổ sung danh mục và CHUAN-THEME, rồi làm lại đợt 7.

## 10. Đợt 8: Link Google Sheet. Đợt 9: Bảng điều khiển

### Đợt 8
| Bước | Việc | Kiểm 1 | Kiểm 2 |
|---|---|---|---|
| [ ] 8.1 — CD, ND | Tệp Sheet mẫu đúng cột mà `question-xlsx-import.ts` đang đọc; hướng dẫn bật "Bất kỳ ai có đường liên kết đều xem được" | Tải về dạng xlsx, chạy lệnh nhập cũ ở chế độ xem trước | Người dùng tự nhân bản và dán thử |
| [ ] 8.2 — C1 | Tải Sheet ở server: chỉ nhận `docs.google.com/spreadsheets`, tự dựng link xuất xlsx, chỉ theo chuyển hướng về tên miền của Google, tối đa 10 MB, quá 20 giây thì dừng | Link lạ, link riêng tư, tệp lớn đều báo rõ | Chuyển hướng về địa chỉ nội bộ bị chặn |
| [ ] 8.3 — C1 | API **xem trước**: dùng `createQuestionXlsxImportPlan`, không ghi gì | Số thêm/sửa/xoá đúng với tệp mẫu | So cơ sở dữ liệu trước và sau: không đổi |
| [ ] 8.4 — C1 | API **xác nhận**: dùng `applyQuestionXlsxImportPlan`, sao lưu trước, khoá khi Quiz đang chơi, chỉ nhận đúng bản vừa xem trước | Câu thêm và câu sửa đều ở `PENDING_REVIEW` | Sheet đổi giữa hai bước thì vẫn ghi đúng bản đã xem, hoặc bắt xem lại |
| [ ] 8.5 — C2 | Ô dán link ở `QuestionReviewPage.tsx` theo mẫu hình được duyệt; câu bị xoá phải tô rõ | Ảnh khớp mẫu | Người dùng tự làm trọn một lượt |
| [ ] 8.6 — CD, ND | Cổng gộp; công tắc mặc định tắt | Mục 11 | Khôi phục được từ bản sao lưu |

Không tự đồng bộ. Không tự duyệt câu. Link không ghi vào nhật ký công khai.

### Đợt 9
| Bước | Việc | Kiểm 1 | Kiểm 2 |
|---|---|---|---|
| [ ] 9.1 — CD, ND | Mẫu hình ba mục Điều khiển / Chuẩn bị / Cài đặt | Mọi khối ở PLAN mục 4 đều có chỗ | Người dùng duyệt |
| [ ] 9.2 — C2 | Khung menu mới sau công tắc, trang cũ còn nguyên | Mọi trang cũ mở được | Đi hết danh sách khối bằng tay |
| [ ] 9.3 — C2 | Màn Điều khiển của Cinema | Thao tác khi live tối đa 2 lần bấm | So từng nút với bản cũ |
| [ ] 9.4 — C2 | Màn Điều khiển của Quiz | Như trên | Như trên |
| [ ] 9.5 — C2 | Gom Chuẩn bị và Cài đặt | Không mất cài đặt nào | Không tràn ở 900–1100 px |
| [ ] 9.6 — CD, ND | Cổng gộp; nút "Giao diện cũ" giữ qua một buổi live | Mục 11 | Chạy giả lập một buổi chỉ dùng giao diện mới |

## 11. Cổng gộp dùng cho mọi đợt

Đi lần lượt, trượt một dòng là không gộp:

- [ ] Graphify trước gộp: `callers`, `importers` của các ký hiệu đã sửa; đối chiếu lại bằng `git grep`.
- [ ] `pnpm typecheck`; `pnpm test`, chạy được cả khi không có ảnh ngoài git.
- [ ] E2E đầy đủ hai lượt: Cinema tắt và bật. Dùng trình duyệt `chromium`, không mở cửa sổ trên máy người dùng.
- [ ] Theme mặc định khớp từng điểm ảnh, trừ vùng đồng hồ và video.
- [ ] Hộp của mọi khung giống trước, sai số 0 px.
- [ ] Đợt có đụng Cinema: C-0916 đo xen kẽ cũ/mới bốn cặp, mỗi mẫu 30 giây. Mọi mẫu mới dưới 1% **và** trung bình không quá bản cũ 0,1 điểm. Mốc cũ ngày 23/12: trung bình 0,22%.
- [ ] CD phóng to ảnh, kiểm bằng mắt.
- [ ] Người dùng duyệt, lúc không live.
- [ ] Sau gộp: kiểm liên kết `@quiz/*`, dựng lại web và server, chạy thử bản đóng gói, graphify lại.
- [ ] Dọn tệp tạm và tiến trình của đợt đó. Cập nhật bảng ở mục 1 và `docs/HANDOFF.md`.

**Mẫu báo cáo mỗi bước**

```text
Bước: 1.3        Commit: ________        Nhánh: ________
Tệp đã sửa: ...              Ngoài danh sách bước: không / có (vì sao)
Kiểm 1: lệnh + kết quả thật
Chưa kiểm được: ...
Kiểm 2 (CD): cách kiểm khác + kết quả       ĐẠT / KHÔNG
```

## 12. Đối chiếu yêu cầu

| Yêu cầu của người dùng | Làm ở |
|---|---|
| Quiz hết giao diện cũ, có Winterlands | Đợt 0, 7 |
| Đính link câu hỏi (Google Sheet) | Đợt 8 |
| Cinema đổi theme mỗi sự kiện như Quiz | Đợt 3, 4, 5 |
| Một theme cho cả hai chế độ | 2.2, 2.3, 6.3 |
| Bảng điều khiển tối giản | Đợt 6, 9 |
| Da tách khỏi máy | 2.2 – 2.6, 2.9 |
| Thay da không lỗi giao diện | 1.5, 2.8, 4.3, mục 11 |
| Thay da không ảnh hưởng code | Tiêu chí đạt của đợt 7 |
| Có chuẩn chi tiết như Quiz | CHUAN-THEME; 2.10, 2.11 |
| Kiểm hai lần | Luật 2 ở mục 0 |

## 13. Việc phát sinh

Ghi vào đây: ngày, thấy ở bước nào, việc gì, ai quyết. Chưa có.

## Phụ lục A. Bảng màu Winterlands đề xuất

**Đề xuất, chờ người dùng duyệt ở bước 0.3.** Đổi một màu gốc thì tính lại các dòng suy ra từ nó.

| Màu gốc | Mặc định | Winterlands |
|---|---|---|
| `ink` | `#121632` | `#0A1B33` |
| `deep` | `#2D387F` | `#1F4E7F` |
| `violet` | `#7049F5` | `#2869BE` |
| `neon` | `#B18CFF` | `#9FDCFF` |
| `sky` | `#8CC8FB` | `#C4ECFF` |
| `gold` | `#FFCC58` | `#FFD27A` |
| `pink` | `#D24470` | `#C24B7A` |
| `coral` | `#E47E5F` | `#E08A63` |
| `paper` | `#f7f7ff` | `#F5FBFF` |

Tương phản (yêu cầu chữ thường từ 4,5:1): `paper` trên `ink` 16,5; `paper` trên `deep` 8,2; `paper` trên `violet` 5,2; `gold` trên `ink` 12,1; `gold` trên `deep` 6,0; `sky` trên `deep` 6,8; `neon` trên `deep` 5,8.

**31 mục tính ra:**

| Mục | Công thức | Giá trị Winterlands |
|---|---|---|
| `bg-main` | ink | `#0A1B33` |
| `bg-panel` | deep | `#1F4E7F` |
| `bg-panel-soft` | ink 90% | `rgba(10, 27, 51, 0.9)` |
| `text-primary` | paper | `#F5FBFF` |
| `text-muted` | paper 72% | `rgba(245, 251, 255, 0.72)` |
| `text-subtle` | paper 50% | `rgba(245, 251, 255, 0.5)` |
| `accent` | violet | `#2869BE` |
| `timer` | gold | `#FFD27A` |
| `seat-accent` | sky | `#C4ECFF` |
| `leaderboard-row` | deep 72% | `rgba(31, 78, 127, 0.72)` |
| `border-glow` | sky 38% | `rgba(196, 236, 255, 0.38)` |
| `violet-glow` | violet 42% | `rgba(40, 105, 190, 0.42)` |
| `gold-glow` | gold 65% | `rgba(255, 210, 122, 0.65)` |
| `sky-glow` | sky 25% | `rgba(196, 236, 255, 0.25)` |
| `storm-gradient` | ink → deep → ink | `linear-gradient(160deg, #0A1B33, #1F4E7F 55%, #0A1B33)` |
| `question-gradient` | violet 28% → deep 25% | `linear-gradient(110deg, rgba(40, 105, 190, 0.28), rgba(31, 78, 127, 0.25))` |
| `panel-gradient` | deep 93% → (40% deep + 60% ink) 91% | `linear-gradient(105deg, rgba(31, 78, 127, 0.93), rgba(18, 47, 81, 0.91))` |
| `accent-soft` | violet 35% | `rgba(40, 105, 190, 0.35)` |
| `coral-soft` | coral 35% | `rgba(224, 138, 99, 0.35)` |
| `deep-soft` | deep 35% | `rgba(31, 78, 127, 0.35)` |
| `gold-soft` | gold 35% | `rgba(255, 210, 122, 0.35)` |
| `ink-soft` | ink 35% | `rgba(10, 27, 51, 0.35)` |
| `leaderboard-row-soft` | deep 35% | `rgba(31, 78, 127, 0.35)` |
| `neon-soft` | neon 35% | `rgba(159, 220, 255, 0.35)` |
| `paper-soft` | paper 35% | `rgba(245, 251, 255, 0.35)` |
| `pink-soft` | pink 35% | `rgba(194, 75, 122, 0.35)` |
| `seat-accent-soft` | sky 35% | `rgba(196, 236, 255, 0.35)` |
| `sky-soft` | sky 35% | `rgba(196, 236, 255, 0.35)` |
| `text-primary-soft` | paper 35% | `rgba(245, 251, 255, 0.35)` |
| `timer-soft` | gold 35% | `rgba(255, 210, 122, 0.35)` |
| `violet-soft` | violet 35% | `rgba(40, 105, 190, 0.35)` |

**15 mục giữ nguyên:** `font-body`, `font-display`, `answer-a`, `answer-b`, `answer-c`, `answer-d`, `correct`, `wrong`, `answer-a-soft`, `answer-b-soft`, `answer-c-soft`, `answer-d-soft`, `correct-soft`, `wrong-soft`, `transparent`. Đây là màu đáp án, đúng, sai, font và nền trong suốt.

### Màu Cinema tính từ 9 màu gốc

Cùng quy tắc: có `palette` thì server tính, người làm hình ghi tay thì giá trị ghi tay thắng. Theme mặc định không tính, giữ màu cũ. Cột phải là đề xuất cho Winterlands, duyệt ở bước 3.7.

| Mục | Công thức | Winterlands |
|---|---|---|
| `cinema.background` | ink 35% + đen | `#040912` |
| `cinema.screen` | ink 45% + đen | `#040C17` |
| `cinema.frame` | sky | `#C4ECFF` |
| `cinema.floor` | ink 30% + đen | `#03080F` |
| `cinema.lighting` | neon | `#9FDCFF` |
| `cinema.crowd` | đen | `#000000` |
| `cinema.text` | paper | `#F5FBFF` |
| `cinema.gold` | gold | `#FFD27A` |
| `cinema.text-muted` | paper 78% + ink | `#C1CAD2` |
| `cinema.panel` | ink 70% + đen | `#071324` |
| `cinema.row` | trắng | `#FFFFFF` |
| `cinema.bar-track` | deep 45% + ink | `#133255` |
| `cinema.bar-fill` | neon | `#9FDCFF` |
| `cinema.chip` | deep 60% + ink | `#173A61` |
| `cinema.top` | gold sáng → gold | `linear-gradient(180deg, #FFE2A9, #FFD27A)` |
| `cinema.top-text` | ink | `#0A1B33` |
| `cinema.step-line` | sky | `#C4ECFF` |
| `cinema.screen-glow` | violet | `#2869BE` |
| `cinema.hype-fill` | violet → neon → paper | `linear-gradient(90deg, #2869BE, #9FDCFF, #F5FBFF)` |

Tương phản: `text` trên `panel` 17,8; `text-muted` trên `panel` 11,2; `gold` trên `chip` 8,1; `text` trên `crowd` 20,1; `text` trên `bar-track` 12,5; chữ bảng tên hạng đầu 12,1.

## Phụ lục B. Nối màu Cinema, từng chỗ một

Lập từ `cinema.css` trên nhánh `coordinator/nhac-cho-binh-chon` @ `37c2e0ea9`: **166 giá trị màu, 122 nối theme, 44 giữ nguyên**. Bước 3.1 phải dựng lại bảng này nếu tệp đã đổi. Tên ngắn `gold` nghĩa là `cinema.gold`; `@.78` nghĩa là dùng màu đó ở độ đậm 78% (xem bước 3.2). `top` và `hype-fill` thay cả dải chuyển sắc bằng một biến. Các mục khác là màu đặc.

| # | Nơi dùng | Thuộc tính | Giá trị hiện tại (giữ làm dự phòng) | Nối vào |
|---:|---|---|---|---|
| 1 | `.cinema-stage` | --cinema-ivory | `#fff1cf` | text |
| 2 | `.cinema-stage` | background | `#080706` | background |
| 3 | `.cinema-light-sweep::before` | background | `rgba(255, 237, 185, .72) · rgba(255, 250, 228, .92)` | lighting @.72; lighting @.92 |
| 4 | `.cinema-screen-surface` | background | `#000` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 5 | `.cinema-screen-video` | background | `#080706` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 6 | `.cinema-screen-youtube` | background | `#080706` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 7 | `.cinema-under-screen` | background | `rgba(4, 5, 12, 0) · rgba(4, 5, 12, .46) · rgba(4, 5, 12, .92)` | floor @0; floor @.46; floor @.92 |
| 8 | `.cinema-under-screen` | -webkit-mask-image | `#000` | GIỮ: mặt nạ |
| 9 | `.cinema-under-screen` | mask-image | `#000` | GIỮ: mặt nạ |
| 10 | `.cinema-under-screen::after` | background | `rgba(40, 120, 255, .588)` | screen-glow @.588 |
| 11 | `.cinema-stage[data-state="POLL"] .cinema-under-screen::after` | background-color | `rgba(255, 150, 60, .588)` | lighting @.588 |
| 12 | `.cinema-stage[data-state="RESULT"] .cinema-under-screen::after` | background-color | `rgba(255, 200, 90, .588)` | lighting @.588 |
| 13 | `.cinema-floor` | background | `#06060a` | floor |
| 14 | `.cinema-floor-edge-mask` | background | `#06060a` | floor |
| 15 | `.cinema-floor-line::before` | background | `rgb(255, 214, 140)` | step-line |
| 16 | `.cinema-floor-line::after` | background | `rgba(255, 160, 50, .78)` | lighting @.78 |
| 17 | `.cinema-floor-reflection` | -webkit-mask-image | `rgba(0, 0, 0, .5)` | GIỮ: mặt nạ |
| 18 | `.cinema-floor-reflection` | mask-image | `rgba(0, 0, 0, .5)` | GIỮ: mặt nạ |
| 19 | `.cinema-row1-feather` | background | `rgba(7, 7, 12, 0) · rgba(7, 7, 12, .23) · rgba(7, 7, 12, .92)` | floor @0; floor @.23; floor @.92 |
| 20 | `.cinema-step` | background | `rgba(7, 7, 12, .92)` | floor @.92 |
| 21 | `.cinema-step::before` | background | `rgba(2, 2, 6, .94)` | floor @.94 |
| 22 | `.cinema-step::after` | background | `rgba(255, 170, 60, .78) · rgba(255, 214, 140, 1)` | lighting @.78; step-line |
| 23 | `.cinema-step::after` | filter | `rgba(255, 165, 50, var(--cinema-step-glow-alpha))` | lighting @biến độ sáng bậc |
| 24 | `.cinema-chair-shadow::before` | background | `rgba(0, 0, 0, .92)` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 25 | `.cinema-head-shadow` | background | `rgba(0, 0, 0, .59)` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 26 | `.cinema-nameplate` | border | `#f0c86e` | frame |
| 27 | `.cinema-nameplate` | color | `#faf0dc` | text |
| 28 | `.cinema-nameplate` | background | `rgba(0, 0, 0, .92)` | crowd @.92 |
| 29 | `.cinema-nameplate[data-tier="top"]` | color | `#2d1605` | top-text |
| 30 | `.cinema-nameplate[data-tier="top"]` | border-color | `#fff0be` | gold |
| 31 | `.cinema-nameplate[data-tier="top"]` | background | `rgb(255, 214, 110) · rgb(225, 154, 40)` | top |
| 32 | `.cinema-nameplate[data-tier="top"]` | box-shadow | `rgba(255, 190, 60, .6)` | lighting @.6 |
| 33 | `.cinema-nameplate[data-tier="top"] > b` | color | `#2d1605` | top-text |
| 34 | `.cinema-nameplate-crown` | color | `#f0c350` | gold |
| 35 | `.cinema-nameplate[data-tier="top"] .cinema-nameplate-crown` | color | `rgb(200, 20, 45)` | GIỮ: đỏ vương miện hạng đầu |
| 36 | `.cinema-seat-fallback` | border | `#9b6337` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 37 | `.cinema-seat-fallback` | background | `#26100e · #712b22 · #34120f` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 38 | `.cinema-seat-fallback` | box-shadow | `#a44a32 · #080605` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 39 | `.cinema-head-fallback` | border | `#f4c76c` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 40 | `.cinema-head-fallback` | background | `#87c4ed · #255d87 · #131b2a` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 41 | `.cinema-head-fallback` | box-shadow | `#0b1019` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 42 | `.cinema-nameplate > b` | color | `#faf0dc` | text |
| 43 | `.cinema-lighting i` | background | `rgba(255, 150, 60, .08)` | lighting @.08 |
| 44 | `.cinema-lighting i:nth-child(1)` | background | `rgba(255, 190, 112, .34) · rgba(255, 158, 75, .2) · rgba(255, 145, 62, .035)` | lighting @.34; lighting @.2; lighting @.035 |
| 45 | `.cinema-lighting i:nth-child(2)` | background | `rgba(255, 184, 100, .3) · rgba(255, 150, 60, .04)` | lighting @.3; lighting @.04 |
| 46 | `.cinema-lighting i:nth-child(3)` | background | `rgba(255, 184, 100, .3) · rgba(255, 150, 60, .04)` | lighting @.3; lighting @.04 |
| 47 | `.cinema-lighting i:nth-child(4)` | background | `rgba(255, 154, 68, .04) · rgba(255, 154, 68, .1)` | lighting @.04; lighting @.1 |
| 48 | `.cinema-screen-dim` | background | `rgba(0, 0, 0, .588)` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 49 | `.cinema-screen-result .cinema-screen-dim` | background | `rgba(0, 0, 0, .647)` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 50 | `.cinema-screen-idle, .cinema-screen-poll, .cinema-screen-result, .cinema-screen-ended` | color | `#faf4e6` | text |
| 51 | `.cinema-idle-screen` | background | `rgb(6, 7, 14)` | screen |
| 52 | `.cinema-idle-title` | color | `#f0c86e` | gold |
| 53 | `.cinema-idle-divider` | background | `rgba(240, 200, 110, .63)` | frame @.63 |
| 54 | `.cinema-idle-subtitle` | color | `#c8c8d7` | text-muted |
| 55 | `.cinema-poll-card` | border | `#f0c86e` | frame |
| 56 | `.cinema-poll-card` | background | `rgba(8, 10, 22, .8824)` | panel @.8824 |
| 57 | `.cinema-poll-card` | box-shadow | `rgba(255, 170, 60, .78)` | lighting @.78 |
| 58 | `.cinema-poll-heading` | color | `#f0c86e` | gold |
| 59 | `.cinema-poll-divider` | background | `rgba(240, 200, 110, .55)` | frame @.55 |
| 60 | `.cinema-poll-question` | color | `#faf4e6` | text |
| 61 | `.cinema-poll-subheading` | color | `#c8c8d7` | text-muted |
| 62 | `.cinema-poll-live-tally` | color | `#faf4e6` | text |
| 63 | `.cinema-poll-live-tally > span > b` | color | `#c8c8d7` | text-muted |
| 64 | `.cinema-poll-live-tally > span > small` | color | `#f0c86e` | gold |
| 65 | `.cinema-poll-timer` | border | `#f0c86e` | frame |
| 66 | `.cinema-poll-timer` | color | `#f0c86e` | gold |
| 67 | `.cinema-poll-timer` | background | `rgb(60, 30, 6)` | chip |
| 68 | `.cinema-poll-result-footer` | color | `#c8c8d7` | text-muted |
| 69 | `.cinema-poll-card.is-compact .cinema-poll-timer, .cinema-poll-compact-total` | border | `#f0c86e` | frame |
| 70 | `.cinema-poll-card.is-compact .cinema-poll-timer, .cinema-poll-compact-total` | background | `#3a2410` | chip |
| 71 | `.cinema-poll-card.is-compact .cinema-poll-timer, .cinema-poll-compact-total` | color | `#ffe2a0` | gold |
| 72 | `.cinema-poll-compact-option` | background | `rgba(255, 255, 255, .08)` | row @.08 |
| 73 | `.cinema-poll-compact-option` | color | `#faf4e6` | text |
| 74 | `.cinema-poll-compact-option > b` | background | `#f0c86e` | gold |
| 75 | `.cinema-poll-compact-option > b` | color | `#241505` | top-text |
| 76 | `.cinema-poll-compact-option > i` | color | `#ffe2a0` | gold |
| 77 | `.cinema-poll-compact-option.is-lead` | outline | `#ffcf4a` | gold |
| 78 | `.cinema-poll-compact-option.is-lead` | background | `rgba(255, 207, 74, .19)` | gold @.19 |
| 79 | `.cinema-audio-unlock` | border | `#f5d78e` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 80 | `.cinema-audio-unlock` | color | `#fff3cd` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 81 | `.cinema-audio-unlock` | background | `#160f08dd` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 82 | `.cinema-result-card` | border | `#f0c86e` | frame |
| 83 | `.cinema-result-card` | background | `rgba(8, 10, 22, .8824)` | panel @.8824 |
| 84 | `.cinema-result-card` | box-shadow | `rgba(255, 170, 60, .78)` | lighting @.78 |
| 85 | `.cinema-result-heading` | color | `#f0c86e` | gold |
| 86 | `.cinema-result-question` | color | `#c8c8d7` | text-muted |
| 87 | `.cinema-result-row` | border | `rgba(240, 200, 110, .43)` | frame @.43 |
| 88 | `.cinema-result-row` | background | `rgba(255, 255, 255, .071)` | row @.071 |
| 89 | `.cinema-result-row:first-child` | border-color | `#f0c86e` | frame |
| 90 | `.cinema-result-row:first-child` | background | `rgba(255, 255, 255, .118)` | row @.118 |
| 91 | `.cinema-result-row:first-child` | box-shadow | `rgba(255, 190, 70, .9)` | lighting @.9 |
| 92 | `.cinema-result-rank` | color | `#f0c86e` | gold |
| 93 | `.cinema-result-name` | color | `#faf4e6` | text |
| 94 | `.cinema-result-bar` | background | `rgb(40, 40, 56)` | bar-track |
| 95 | `.cinema-result-bar i` | background | `rgb(245, 185, 70)` | bar-fill |
| 96 | `.cinema-result-row > small` | color | `#faf4e6` | text |
| 97 | `.cinema-result-row > small b` | color | `#f0c86e` | gold |
| 98 | `.cinema-result-footer` | color | `#c8c8d7` | text-muted |
| 99 | `.cinema-mc-bubble` | border | `#f0c86e` | frame |
| 100 | `.cinema-mc-bubble` | color | `#faf4e6` | text |
| 101 | `.cinema-mc-bubble` | background | `rgba(8, 10, 22, .9)` | panel @.9 |
| 102 | `.cinema-mc-bubble` | box-shadow | `rgba(255, 170, 60, .5)` | lighting @.5 |
| 103 | `.cinema-screen-ended` | background | `#06070e` | screen |
| 104 | `.cinema-screen-ended > b` | color | `#f0c86e` | gold |
| 105 | `.cinema-screen-ended > small` | color | `#e9d8ad` | text-muted |
| 106 | `.cinema-result-kicker` | color | `#e4c376` | gold |
| 107 | `@property --spill` | initial-value | `rgb(40 120 255)` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 108 | `.cinema-house-dim` | background | `#020308` | GIỮ: bóng, video hoặc dự phòng kỹ thuật |
| 109 | `.cinema-house-dim` | -webkit-mask-image | `rgba(0,0,0,.45) · #000` | GIỮ: mặt nạ |
| 110 | `.cinema-house-dim` | mask-image | `rgba(0,0,0,.45) · #000` | GIỮ: mặt nạ |
| 111 | `.cinema-glint` | background | `rgba(255,214,140,.55) · rgba(255,190,90,.18)` | lighting @.55; lighting @.18 |
| 112 | `.cinema-sweep-bar` | background | `rgba(255,236,190,.25)` | lighting @.25 |
| 113 | `.cinema-sweep-logo .cinema-sweep-bar` | background | `rgba(255,236,190,.25)` | lighting @.25 |
| 114 | `.cinema-floor-sweep i` | background | `rgba(255,205,110,.18) · rgba(255,232,170,.28)` | lighting @.18; lighting @.28 |
| 115 | `.cinema-hype-party-glow` | background | `rgba(255,189,76,.13) · rgba(255,176,54,.07) · rgba(255,156,40,.03)` | lighting @.13; lighting @.07; lighting @.03 |
| 116 | `.cinema-hype-lit-stick > b` | background | `#ff2f9a · #fff` | GIỮ: đèn do người dùng chọn |
| 117 | `.cinema-hype-lit-stick > b` | box-shadow | `#ff2f9a` | GIỮ: đèn do người dùng chọn |
| 118 | `.cinema-stage[data-hype-led-mode="same"]:not([data-hype-led-custom="true"]) .cinema-hype-lit-stick > b` | --hype-stick-color | `#ff2f9a` | GIỮ: đèn do người dùng chọn |
| 119 | `.cinema-stage[data-hype-led-mode="alt"]:not([data-hype-led-custom="true"]) .cinema-hype-lit-stick[data-led-group="a"] > b` | --hype-stick-color | `#ff2f9a` | GIỮ: đèn do người dùng chọn |
| 120 | `.cinema-stage[data-hype-led-mode="alt"]:not([data-hype-led-custom="true"]) .cinema-hype-lit-stick[data-led-group="b"] > b` | --hype-stick-color | `#12b8ff` | GIỮ: đèn do người dùng chọn |
| 121 | `.cinema-stage[data-hype-led-mode="wave"]:not([data-hype-led-custom="true"]) .cinema-hype-lit-stick > b` | --hype-stick-color | `#ff2f9a` | GIỮ: đèn do người dùng chọn |
| 122 | `.cinema-hype-bar` | color | `#ffe2a0` | gold |
| 123 | `.cinema-hype-bar` | text-shadow | `#000` | GIỮ: bóng chữ |
| 124 | `.cinema-hype-label` | color | `#ffe2a0` | gold |
| 125 | `.cinema-hype-hint` | color | `#fff` | text |
| 126 | `.cinema-hype-prompt` | color | `#fff` | text |
| 127 | `.cinema-hype-track` | border | `#b98a3a` | frame |
| 128 | `.cinema-hype-track` | background | `rgba(18,10,6,.8)` | bar-track |
| 129 | `.cinema-hype-fill` | background | `#ff7a18 · #ffcf4a · #fff3c4` | hype-fill |
| 130 | `.cinema-hype-fill[data-phase="REST"]` | background | `#8d7a55 · #c9b27a` | text-muted |

Số chỗ theo mục: `lighting` 33, `gold` 18, `floor` 13, `text` 12, `frame` 11, `text-muted` 9, `top-text` 3, `panel` 3, `row` 3, `hype-fill` 3, `step-line` 2, `top` 2, `screen` 2, `chip` 2, `bar-track` 2, `background` 1, `screen-glow` 1, `crowd` 1, `bar-fill` 1.
## Phụ lục C. Ảnh và âm thanh Cinema: mã ô nối vào đâu

| Mã | Khoá trong `theme.json` | Đang ghi thẳng ở |
|---|---|---|
| N101 | `cinemaAssets."cinema.hall"` | `CinemaStage.tsx` `CINEMA_A01_ASSET` |
| N102–N105 | `"cinema.light.frame"`, `"cinema.light.topLeft"`, `"cinema.light.topRight"`, `"cinema.light.floor"` | `CinemaStage.tsx`, mảng đèn rạp ngay dưới `CINEMA_SILK_SWEEP_MASK_ASSET` |
| N106 | `"cinema.light.frameMask"` | `CINEMA_FRAME_SWEEP_MASK_ASSET` |
| N107 | `"cinema.silk"` | `CINEMA_SILK_ASSET` |
| N108 | `"cinema.silkMask"` | `CINEMA_SILK_SWEEP_MASK_ASSET` |
| N109 | `"cinema.waitingBackground"` **(khoá đã có)** | `CinemaStage.tsx`, `useTheme()` |
| L101 | `"cinema.logo"` **(khoá đã có)** | `CINEMA_LOGO_ASSET`; `--cinema-logo-mask` ở `CinemaStage.tsx` và `CinemaFxLayer.tsx` |
| I101 | `"cinema.chair"` | `cinemaAudience.ts` `CINEMA_CHAIR_ASSET`; `cinema.css` 2 dòng mặt nạ |
| V101 | `"cinema.chibiBank"` + `cinemaSprites` **(khoá đã có)** | `CINEMA_CHARACTER_ASSET_ROOT` |
| V102 | `"cinema.frontRowBank"` **(khoá đã có)** | `CINEMA_FRONT_ROW_ASSET_ROOT` |
| A101, A102 | `"cinema.music.1"`, `"cinema.music.2"` | `contracts/src/index.ts` `CINEMA_WAITING_MUSIC_TRACKS` |
| K101–K109 | `skinAssets.K101` … `K109` | Chưa có ảnh, đang vẽ bằng màu |

Khoá `cinema.curtain` đã khai từ trước nhưng không có chỗ dùng: giữ để gói cũ không lỗi, không đưa vào chuẩn. Hai ảnh `silk-bottom-light-left/right.png` đang tắt trong CSS: xem bước 5.4.

Tổng: 18 dòng đường dẫn ảnh ghi thẳng ở Cinema (12 + 1 + 2 + 3), trong đó 2 dòng là ảnh sáng lụa đang tắt. Cộng 2 dòng nhạc ở `contracts`.

## Phụ lục D. Chữ Cinema

| Mã | Khoá `cinemaTexts` | Đang lấy ở |
|---|---|---|
| T101 | `idleHeading` | `CINEMA_COPY.idleHeading`, dùng 2 chỗ |
| T102 | `pollHeading` | `CINEMA_COPY.pollHeading` |
| T103 | `pollCompactLabel` | `CinemaStage.tsx`, chữ `'BÌNH CHỌN'` viết thẳng |
| T104 | `resultHeading` | `CINEMA_COPY.resultHeading` |
| T105 | `resultCompactLabel` | `CinemaStage.tsx`, chữ `'KẾT QUẢ'` viết thẳng, cùng dòng T103 |
| T106 | `endedKicker` | `CINEMA_COPY.endedKicker` |
| T107 | `endedHeading` | `CINEMA_COPY.endedHeading` |
| T108 | `endedThanks` | `CINEMA_COPY.endedThanks` |
| T109 | `hypeLabel` | `CinemaStage.tsx`, chữ `'ĐỘ CHÁY'` viết thẳng |
| T110 | `hypePartyLabel` | `CinemaStage.tsx`, chữ `'CẢ RẠP QUẨY!'` viết thẳng |

Không đưa vào theme: `NGHỈ LẤY SỨC` (kèm đồng hồ), câu hướng dẫn thả tim và bình chọn, các chữ giả lập.

## Phụ lục E. Phiếu sự kiện

```text
Tên sự kiện:                    Mã gói (vd tet-2027):
Ngày live đầu tiên:             Hạn duyệt ảnh:
Chế độ: [ ] Quiz [ ] Cinema     Mức: [ ] 1 [ ] 2 [ ] 3
Ảnh cảm hứng / KV:
Màu chủ đạo mong muốn:          Màu phải tránh:
Logo ngang cho Cinema: [ ] có [ ] chưa
Chữ tiêu đề riêng:
Người làm hình:                 Người duyệt:
```

## Phụ lục F. Plan này đã được kiểm hai lượt (24/12/2026)

| Lượt | Cách kiểm | Kết quả |
|---|---|---|
| 1. Dẫn chứng | Dò tự động mọi tên tệp, tên hàm, mã ô, số bước trong plan với code và CHUAN-THEME | Khớp. Tên chưa có trong code đều là thứ plan sẽ tạo. Tìm ra 8 bước thiếu lượt kiểm, đã bổ sung |
| 2. Thiếu sót | Đi ngược từ kết quả về từng bước; tính lại số liệu bằng cách khác | 67 bước. 9 + 31 + 15 = 55 mục, phủ đủ gói Winterlands thật. 166 giá trị màu Cinema đếm lại trùng nhau. Tìm ra và bổ sung: công thức 19 màu Cinema, font tiêu đề Cinema, phạm vi công tắc, đóng gói mã 3 chữ số, đường gửi báo cáo ảnh lỗi |

**Chưa kiểm được trên giấy:** màu nhìn thật trong game (0.5, 3.7), vùng giữ góc K101–K109 (4.4), tải máy (mục 11). Các bước đó có điểm dừng chờ duyệt.
