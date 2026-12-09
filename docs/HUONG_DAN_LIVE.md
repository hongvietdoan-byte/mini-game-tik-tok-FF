# Hướng dẫn chạy thử TikTok LIVE Quiz — Nhà Thông Thái Free Fire

## Đường chạy dùng ngày 12–14/11

Trong các buổi chạy thử 12–14/11, chỉ dùng source-run bằng `CHAY_GAME.cmd` ở checkout repo. Bộ cài Electron/NSIS đang **DEFERRED**, không dùng cho các buổi này.

`CHAY_GAME.cmd` cố định cơ sở dữ liệu tại `<checkout>/data/quiz.db` và in commit cùng đường dẫn DB. Trước khi backup, mở server hoặc cửa sổ game, launcher đối chiếu `apps/dashboard/dist` và `apps/overlay/dist` với `HEAD` theo cùng quy tắc preflight. Nếu thiếu hoặc source web liên quan đã đổi, launcher tự chạy `corepack pnpm build:web`, sau đó xác minh lại hai bản build; trong lúc đó console hiện `Đang cập nhật giao diện…`. Nếu build hoặc xác minh lỗi, launcher dừng và không mở game với dist cũ. Khi dist còn khớp, bước build được bỏ qua để khởi động nhanh. Sau đó launcher tạo backup trước khi mở server. Dữ liệu ứng dụng Electron trong thư mục người dùng/AppData là một kho riêng; không dùng hoặc trộn kho đó trong các buổi này.

Backup mặc định nằm ở `backups/<yyyymmdd-hhmmss>/` và không được commit. Có thể xác minh hoặc khôi phục thủ công từ thư mục repo:

```powershell
py tools/backup.py verify --from "backups/<ten-thu-muc-backup>"
py tools/backup.py restore --from "backups/<ten-thu-muc-backup>"
```

Lệnh khôi phục yêu cầu gõ `KHÔI_PHỤC`; chỉ làm sau khi đã đóng `CHAY_GAME.cmd`/server. Khôi phục ghi đè `data/quiz.db` và các asset trong backup. Nếu cần xác nhận tự động, chỉ thêm `--yes` khi đã kiểm tra đúng thư mục backup và đích.

## 1. Bật tool game

1. Nhấp đúp `CHAY_GAME.cmd` ở thư mục dự án.
2. Không tắt cửa sổ đen khi server đang dùng; tắt cửa sổ sẽ dừng game.
3. Sau khi server sẵn sàng, `CHAY_GAME.cmd` tự mở hai cửa sổ app Edge: cửa sổ game overlay `role=program` (có âm thanh) và Dashboard. Game mặc định có viewport trang **1080×1920 CSS px**. Launcher dùng DevTools cục bộ để đo `window.innerWidth/innerHeight`, điều chỉnh cửa sổ sau khi Edge mở và chỉ in `Khung game: 1080×1920 ✓` khi số đo thực tế khớp. Nếu Edge/Windows giới hạn cửa sổ, console in kích thước đo được cùng cảnh báo thay vì báo thành công. Cửa sổ game có cờ cho phép tự phát âm thanh; hai cửa sổ dùng profile riêng dưới `data/` và không dùng profile Edge cá nhân.
4. Nếu máy yếu hoặc cần viewport nhỏ hơn, truyền chiều rộng rồi chiều cao khi chạy launcher, ví dụ `CHAY_GAME.cmd 720 1280`, hoặc đặt `QUIZ_PROGRAM_WIDTH=720` và `QUIZ_PROGRAM_HEIGHT=1280` trong môi trường trước khi chạy. Tham số dòng lệnh được ưu tiên hơn biến môi trường; mặc định lần lượt là `1080` và `1920`. Kích thước được giới hạn trong khoảng 320–7680 CSS px.
5. Ở ô “Mã quản trị”, bấm **Ctrl+V** rồi đăng nhập. Mã được chép vào clipboard; file gốc nằm ở `data/admin-token.txt`.
6. Trình hướng dẫn kiểm tra Backend, Database và Mock. TikTok cần username của kênh đang LIVE.

### Lưu ý: gom lô ghi dữ liệu (bật mặc định từ bản nghiệm thu 12/12)

- `CHAY_GAME.cmd` bật sẵn chế độ **gom lô ghi dữ liệu** (`QUIZ_PERSIST_COALESCE=1`). Cửa sổ đen in dòng `[quiz] Gom lo ghi du lieu: BAT`.
- Tác dụng: khi đông người chơi, server ghi đáp án/bình luận vào database theo lô lớn thay vì từng lô nhỏ. Đo ở 5.000 người, độ trễ ghi p99 giảm từ khoảng 17,7 giây xuống khoảng 0,3 giây. Cách chơi, câu hỏi, điểm và giao diện **không đổi**.
- Khi ghi theo lô lớn, dữ liệu vẫn được ghi đủ; chỉ khác là mỗi lần ghi gộp nhiều dòng hơn.
- Vẫn như trước: **không tắt cửa sổ đen giữa vòng chơi**. Dừng đột ngột khi còn hàng chờ ghi có thể mất phần đáp án chưa kịp ghi. Kết thúc vòng, chờ vài giây rồi mới tắt.
- Muốn tắt (quay về cách ghi cũ, ví dụ để so sánh khi có lỗi): mở PowerShell ở thư mục dự án, chạy `$env:QUIZ_PERSIST_COALESCE='0'; .\CHAY_GAME.cmd`. Dòng trong cửa sổ đen sẽ đổi thành `TAT`.

## 2. Đưa overlay vào TikTok LIVE Studio

1. Chọn bố cục dọc (Portrait 9:16).
2. Thêm nguồn **Window Capture** và chọn cửa sổ Edge **Nhà Thông Thái Free Fire · Overlay** do `CHAY_GAME.cmd` mở. Đây đã là overlay `role=program` có âm thanh; không thêm một nguồn Link / Web `role=program` thứ hai.
3. Đặt nguồn ở lớp trên cùng và căn phủ khung hình dọc 9:16. Giữ viewport nguồn tại 1080×1920 để capture theo kích thước canvas, không phóng nguồn 540×960 như cấu hình cũ. Dòng xác minh trong console của `CHAY_GAME.cmd` đo vùng trang (không tính viền/thanh tiêu đề); nếu LIVE Studio đưa cả thanh tiêu đề vào nguồn, crop phần khung ngoài trong LIVE Studio rồi căn lại vùng trang vào canvas.
4. Tạo phiên rồi kiểm tra preflight: `overlayAck` và `overlayAudio` phải PASS. Cửa sổ program dùng profile riêng và cờ autoplay để gửi ACK âm thanh đang chạy; không mở cửa sổ overlay `role=preview`.
5. Nếu preflight báo `overlayAudio` WARN hoặc không nghe tiếng, kiểm tra cửa sổ program không bị mute, trạng thái audio là `running`, và tùy chọn thu âm thanh ứng dụng của nguồn Window Capture trong LIVE Studio.
6. Nếu không thể dùng Window Capture, đóng cửa sổ game do `CHAY_GAME.cmd` mở rồi mới dùng URL `http://127.0.0.1:8787/overlay/?role=program` làm nguồn Link / Web. Không để cả cửa sổ Edge và nguồn Link cùng mở `role=program`.

## 3. Chạy một vòng

1. Tạo phiên **TikTok** cho LIVE thật hoặc **Mô phỏng (MOCK)** để tập dượt.
2. Với TikTok, chỉ dùng đủ câu đã APPROVED và không phải DEMO. Chờ kết nối TikTok và overlay đã ACK trạng thái mới nhất.
3. Bấm **Mở sảnh**, sau đó **Bắt đầu vòng**. Nếu server trả `PREFLIGHT_FAILED`, xử lý các mục FAIL rồi kiểm tra lại trước khi bắt đầu. `overlayAudio` ở trạng thái WARN không chặn phiên; nếu trạng thái là `suspended`, bật **Điều khiển âm thanh qua phần mềm** và bỏ tắt tiếng nguồn Link trong LIVE Studio.
   Nếu cần xem đủ kết quả, gọi API preflight có admin token trong PowerShell (token chỉ nằm trong header, không đặt trong URL):

   ```powershell
   $adminToken = (Get-Content data/admin-token.txt -Raw).Trim()
   Invoke-RestMethod -Uri http://127.0.0.1:8787/api/preflight -Headers @{ Authorization = "Bearer $adminToken" }
   Remove-Variable adminToken
   ```
4. MOCK có thể chạy để diễn tập khi preflight còn FAIL; hãy nói rõ với người xem đây là mô phỏng.
5. Giọng MC được bật mặc định khi tạo phiên (có thể tắt trong form nếu cần). Sau khi mở sảnh, chờ 30–60 giây để câu 1 có giọng MC.

## 4. Khi TikTok connector lỗi giữa buổi

1. Bấm **Tạm dừng** ngay khi nhận ra connector mất kết nối; không để câu tiếp tục chạy.
2. Nếu câu hiện tại bị gián đoạn, dùng thao tác **Huỷ câu/VOID** và ghi lý do. Không tự tiếp tục câu cũ khi connector vừa reconnect.
3. Chỉ **Tiếp tục** phiên TikTok sau khi trạng thái kết nối ổn định và operator đã xác nhận.
4. Nếu connector không phục hồi, dừng phiên TikTok. Tạo phiên mới ở chế độ MOCK để tiếp tục diễn tập và thông báo rõ cho khán giả rằng nguồn đã chuyển sang mô phỏng; không mô tả đó là LIVE TikTok.

## Checklist trước buổi chạy

- [ ] `CHAY_GAME.cmd` đang chạy; dòng khởi động cho thấy commit và DB `<checkout>/data/quiz.db`.
- [ ] Backup trước khi server mở đã hoàn tất; backup mới nhất verify được.
- [ ] Dashboard đăng nhập được và overlay hiển thị đúng.
- [ ] Đã tập trọn một vòng MOCK.
- [ ] Với TikTok: tài khoản có quyền LIVE; bấm Go LIVE trước khi tạo phiên TikTok.
- [ ] Câu hỏi cho TikTok đã APPROVED, không DEMO; preflight không còn FAIL.

## Sửa câu hỏi

Với workbook review có sheet `Cau hoi` (cột A–M theo mẫu coordinator), chạy dry-run trước:

```powershell
pnpm questions:import-xlsx "<file.xlsx>"
```

Lệnh mặc định chỉ đọc workbook và DB, in tổng số Giữ/Sửa/Xoá/Thêm, số câu đổi đáp án đúng, chi tiết trước/sau, lỗi/cảnh báo theo dòng và ghi `<ten-file>.import-report.md` cạnh workbook. Hành động được suy ra từ nội dung so với DB; cột L chỉ là gợi ý, có thể để trống. Chỉ `Xoá` ở cột L mới archive câu. Dòng không có ID nhưng có câu hỏi được nhận là câu mới; chủ đề mới sẽ được tạo trong pack. So khớp chủ đề bỏ qua khác biệt hoa/thường và khoảng trắng. Nếu không suy ra được pack từ ID câu hiện hữu (hoặc workbook chỉ có câu mới), truyền thêm `--pack-id <id>`. Chỉ chạy `pnpm questions:import-xlsx "<file.xlsx>" --apply` sau khi dry-run không còn lỗi. Trước khi ghi, lệnh tạo backup SQLite trong thư mục `backups` cạnh DB và áp dụng mọi thay đổi trong một transaction. Sửa/Thêm chuyển câu về `PENDING_REVIEW` + `UNVERIFIED`; Xoá chuyển sang `ARCHIVED`, không xoá lịch sử. Tab Câu hỏi của Dashboard có duyệt hàng loạt để operator duyệt các câu vừa nhập. Cột E chỉ là công thức số ký tự; cột M là ghi chú operator và không được lưu vào DB. Không commit workbook hoặc report chứa nội dung câu hỏi.

Workbook cũ `BO_CAU_HOI.xlsx` dùng sheet `TAT_CA` và tiếp tục theo quy trình dưới đây:

Mở `BO_CAU_HOI.xlsx`, chỉ sửa dữ liệu trong sheet `TAT_CA`, rồi lưu file. Chạy `py tools\question_bank.py import --from BO_CAU_HOI.xlsx --dry-run` để xem lỗi trước; khi đã kiểm tra, chạy lại bỏ `--dry-run` để sao lưu DB và nhập các dòng hợp lệ. `Dùng = KHÔNG` lưu câu ở trạng thái ARCHIVED, không xóa câu hay lịch sử; workbook được tạo bằng `py tools\question_bank.py export --out BO_CAU_HOI.xlsx` và không đưa vào Git.

## Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Dashboard trắng / 404 | `CHAY_GAME.cmd` tự build nếu dist thiếu/cũ. Nếu vẫn lỗi, kiểm tra output build rồi chạy lại launcher. |
| `PREFLIGHT_FAILED` | Mở GET `/api/preflight` bằng admin để xem lý do từng mục; xử lý pool câu hỏi, DB, asset, overlay ACK, nguồn hoặc dist. |
| “Failed to retrieve Room ID” | Kênh chưa LIVE hoặc connector lỗi: tạm dừng và làm theo mục 4. |
| Overlay đứng hình | Trong LIVE Studio, bấm chuột phải vào nguồn rồi Refresh/Reload; chờ overlay ACK trước khi bắt đầu. |
| Quên mã quản trị | Mở `data/admin-token.txt` trên máy chạy source-run. |

## Chạy thử offline

`tools/mock_round_check.ts` tạo một phiên MOCK trên server đang chạy, in preflight, thời gian các pha, số đáp án được nhận và Top 3; cuối lượt script dừng simulator và phiên. Câu hỏi DEMO được bật riêng trong phiên này, trạng thái duyệt câu không bị đổi.

Để tách dữ liệu kiểm tra khỏi DB thường dùng, mở PowerShell ở thư mục repo, chọn thư mục tạm và cổng chưa dùng (ví dụ `18878`), rồi chạy server:

```powershell
$testData = Join-Path $env:TEMP 'quiz-mock-round-check'
New-Item -ItemType Directory -Force $testData | Out-Null
$env:QUIZ_DATA_DIR = $testData
$env:QUIZ_HOST = '127.0.0.1'
$env:QUIZ_PORT = '18878'
corepack pnpm --filter @quiz/server exec tsx src/main.ts
```

Trong cửa sổ PowerShell khác, dùng cùng thư mục dữ liệu và cổng để chạy vòng ngắn 10 câu (giới hạn nhỏ nhất server chấp nhận):

```powershell
$testData = Join-Path $env:TEMP 'quiz-mock-round-check'
corepack pnpm exec tsx tools/mock_round_check.ts --base http://127.0.0.1:18878 --data-dir $testData --questions 10
```

Token được đọc từ `<data-dir>/admin-token.txt`, chỉ gửi trong header Authorization và không in ra. Dừng server bằng Ctrl+C sau khi script kết thúc. Không trỏ `--data-dir` vào thư mục dữ liệu của buổi LIVE khi muốn giữ bài kiểm tra cô lập.
