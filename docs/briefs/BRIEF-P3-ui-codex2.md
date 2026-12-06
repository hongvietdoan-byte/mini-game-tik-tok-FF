# BRIEF P3 giao diện — Thư viện video 2 cách + MC + Bình chọn + Đo tải (Codex 2, thư C-0609)

Nguồn: `docs/briefs/PLAN-loi-chung-quiz-cinema.md` mục 4b, 5 (P3). Lõi P3 (Codex 1, C-0607): `docs/briefs/BRIEF-P3-mcdirector-commentcounter.md`.
Nhánh: `codex2/c-0609-p3-ui`, tạo từ `origin/main`. Làn: **chỉ `apps/dashboard`, `apps/overlay`, `tests/e2e`**. Không sửa `apps/server`, `packages/*` (làn Codex 1). Cần thêm gì ở lõi thì gửi note, không tự sửa.

## 0. Nguyên tắc bắt buộc

- Chỉ chạy nền/headless: không mở cửa sổ, không computer use, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật.
- Test nặng (full E2E) chỉ chạy khi CPU nền < 25 %. Việc nhẹ (typecheck, 1 spec, chụp ảnh) chạy ngay.
- **Không commit ảnh.** Ảnh chụp, so sánh để ở `E:/temp/c-0609/`; xong thì dọn.
- Test phải chạy được khi không có dữ liệu ngoài git (không cần `assets-local`, không cần env riêng).
- Tất cả UI mới chỉ hiện khi cờ `features.cinema` bật, **trừ** bảng đo tải ở Quiz (mục 5), vốn chỉ hiện khi có dữ liệu đo tải. Khi cờ tắt, Quiz giữ nguyên từng pixel; E2E Quiz cũ phải xanh.
- Report **một lần** khi xong hết (kèm ảnh so mẫu). Có thể gửi note giữa chừng nếu bị chặn.

## 1. Ảnh mẫu (bắt buộc dựng giống)

Thư mục: `E:/Ai/2026/Trend mini game tiktok/assets-local/review/p3-ui-mau/`. Thư mục này ngoài git, chỉ để đọc; không copy ảnh vào repo.

| Cảnh | Ảnh | Nội dung |
|---|---|---|
| 1 | `1-cinema-chua-mo.png` | Tải xanh. Thư viện rảnh (3 video). MC đang ẩn, đã soạn 1 câu. Bình chọn chưa mở (form soạn 4 lựa chọn). |
| 2 | `2-cinema-dang-mo.png` | Tải vàng. **Thư viện đang thêm 2 video song song (1 link 46 %, 1 từ máy 80 %).** MC đang nói, hàng chờ 2. Bình chọn đang mở, có thanh kết quả. |
| 3 | `3-cinema-ket-qua.png` | Tải xanh. **Thư viện: link sai (YouTube) báo lỗi ngay dưới ô; 1 việc tải link thất bại có nút Thử lại.** Bình chọn đã đóng, kết quả cuối. |
| 4 | `4-cinema-chan-mem.png` | Hộp xác nhận chặn mềm "Phòng đang đông" khi bấm Mở bình chọn lúc tải vàng/đỏ. |
| 5 | `5-quiz-do-tai.png` | Quiz Live Control: thẻ đo tải ở đầu cột phải (`.side-column`), bảng màu Quiz, đang L1 đỏ. |
| — | `zoom-thu-vien-dang-tai.png` | Ảnh phóng to khung thư viện cảnh 2, dùng để soi chi tiết. |

Kèm theo:
- `*.layout.json` cho mỗi cảnh: bbox `[x, y, w, h]` (px, khung nhìn 1440×900, toạ độ theo trang, đã cộng scroll). Khoá: `load`, `library`, `mc`, `poll`, `modal`, `playbackCard`. Bên trong mỗi khoá có các phần con: `statusPill`, `segmented`, `metrics[]`, `advice`, `urlInput`, `fileButton`, `jobRows[]`, `mediaRows[]`, `inlineError`, `textarea`, `primaryButton`, `chips[]`, `queueItems[]`, `optionRows[]`, `addOption`, `barRows[]`, `totalLine`, `dialog`.
- `p3-mock.mjs`: script đã sinh ra mẫu. **Đây là nguồn CSS và HTML chuẩn**: các class `.p3-*` và các hàm `libCard`, `loadBoard`, `mcCard`, `pollCard`, `bars`, `modal`. Chuyển sang component React. Giữ nguyên số đo, màu, khoảng cách, và đổi tiền tố class sang tên của dashboard (ví dụ `.cinema-p3-*`). Không để lại `style=` inline, trừ độ rộng thanh %.

## 2. Bố cục trang Cinema (cố định, không tự dời)

Từ trên xuống, trong `apps/dashboard/src/CinemaPage.tsx`:

1. `cinema-page-heading` giữ như cũ.
2. **Bảng đo tải** chiếm toàn chiều rộng, đặt ngay trên `.cinema-dashboard-grid`. Mẫu cảnh 1: `[48, 208, 1344, 219]`. Có `margin-top: 18px`.
3. `.cinema-dashboard-grid`, đổi thành `align-items: start`:
   - **Cột trái**: wrapper mới (grid, `gap: 18px`) chứa lần lượt **Thư viện video**, **MC trên màn chiếu**, **Bình chọn**. Rộng 564 px tại 1440.
   - **Cột phải**: thẻ phát video và các thẻ hiện có, giữ nguyên.
4. **Bỏ** dòng `<p className="cinema-poll-state">Bình chọn: IDLE · Phase 1 không nhận comment.</p>` (dòng 364).
5. `cinema-message` và `cinema-mode-notice` không được đẩy lệch bố cục. Chuyển thành toast nổi góc dưới phải, cách mép 24 px, tự ẩn sau 4 s; riêng lỗi thì giữ đến khi người dùng đóng. Mẫu không có hai khối này.

Mốc cảnh 1 (tolerance ±2 px, đo theo gốc `load.box`):

| Phần | Bbox |
|---|---|
| Thư viện | `[48, 445, 564, 556]` |
| MC | `[48, 1019, 564, 565]` |
| Bình chọn | `[48, 1602, 564, 750]` |
| Thẻ phát | `[630, 445, 762, 1219]` |

## 3. Thư viện video — 2 cách thêm, chạy song song (người dùng yêu cầu 06/12)

Thay thẻ "THƯ VIỆN CỤC BỘ" hiện tại (`CinemaPage.tsx:249-260`) bằng `CinemaLibraryPanel.tsx`, dựng theo `libCard()` trong mẫu.

**Thứ tự trong thẻ:**
1. Tiêu đề: eyebrow `THƯ VIỆN`, h2 `Video`, pill `N VIDEO`.
2. Nhãn `Gắn link video`, rồi ô URL (cao 40, placeholder `https://…/video.mp4`) và nút `Thêm link` (primary). Dưới ô là dòng gợi ý; khi lỗi, dòng gợi ý được thay bằng dòng lỗi đỏ `#ff9f8a` 13 px, và viền ô thành `#b0533f`.
3. Vạch chia có chữ `HOẶC`.
4. Nút `Mở từ máy…` và gợi ý `MP4 / WebM, tối đa 2 GB. Chọn được nhiều file.` Input file có `multiple` và `accept="video/mp4,video/webm,.mp4,.webm"`.
5. `Đang thêm · N`: danh sách việc đang chạy. Chỉ hiện khi N > 0.
   - Mỗi dòng gồm tên file (cắt `…` nếu dài), nút Huỷ (hoặc Thử lại khi lỗi), dòng nhỏ `Link|Từ máy · đã nhận / tổng · %`, và thanh tiến độ cao 6 px.
   - Khi lỗi: viền `#7d3b2e`, chữ đỏ, không có thanh tiến độ.
6. `Trong thư viện`: các dòng video.
   - Mỗi dòng: nhãn nguồn rộng 64 px (`Từ máy` / `Link`), tên, dòng phụ `MP4 · 3 phút 12 giây · H.264`, nút `Chọn` / `Đang chọn`.
   - Dòng đang chọn: viền `#9a7a35`, nền `#221e14`.
   - Giữ cảnh báo codec (`item.warning`) thành dòng nhỏ màu vàng dưới dòng phụ.

**"Song song" nghĩa là:**
- Hai cách luôn hiện cùng lúc, **không** có nút chuyển tab.
- Một việc đang tải (link hoặc file) **không khoá** thẻ nào khác. Không dùng cờ `busy` chung cho việc nhập video, vì cờ này hiện khoá cả trang. Trong lúc tải vẫn chọn/phát video, gửi MC, mở bình chọn bình thường.
- Đang tải link vẫn thêm được file từ máy và ngược lại. Tải nhiều file từ máy thì đẩy lần lượt từng file (1 file một lúc). Link do server xếp hàng (tối đa 2 link tải cùng lúc).

**Mở từ máy:**
- Dùng route có sẵn `POST /api/cinema/media/import`.
- Đổi `cinemaApi.importMedia` sang `XMLHttpRequest` để có `upload.onprogress`, phục vụ thanh %. Huỷ thì gọi `xhr.abort()`.
- Kiểm tra phía client trước khi gửi (đuôi .mp4/.webm, ≤ 2 GB) và báo lỗi ngay trên dòng việc, không gửi.
- Việc "Từ máy" chỉ sống ở phía client (state React); reload trang thì mất, chấp nhận.

**Gắn link:**
- Server do Codex 1 làm song song (thư C-0610). Contract chốt bên dưới; trước khi có route, dùng mock trong `cinemaApi`.
- Kiểm tra phía client trước khi gửi: phải là `http(s)://`. Link có host `youtube.com`, `youtu.be`, `tiktok.com`, `facebook.com`, `drive.google.com` thì báo ngay đúng câu trong mẫu cảnh 3 và không gửi. Mọi kiểm tra khác để server quyết.
- Gửi xong thì xoá ô URL và hiện việc mới trong `Đang thêm`.
- Tiến độ lấy từ `jobs[]` trong `GET /api/cinema/media`. Hàm `refresh()` 1 s/lần đã có, không thêm vòng poll mới.

**Contract link (Codex 1 cài đặt; Codex 2 code theo, không sửa `packages/contracts`):**

```ts
// GET /api/cinema/media -> { media: CinemaMediaRecord[]; jobs: CinemaMediaJob[] }   (jobs là additive, có thể thiếu → coi như [])
type CinemaMediaJob = {
  id: string; source: 'LINK'; label: string; fileName: string;
  state: 'QUEUED' | 'DOWNLOADING' | 'PROBING' | 'FAILED';
  receivedBytes: number; totalBytes: number | null; error: string | null; createdAtMs: number;
};
// CinemaMediaRecord thêm (tuỳ chọn): source?: 'FILE' | 'LINK'   (thiếu → 'FILE')
// POST /api/cinema/media/link { url: string; label?: string } -> 202 { ok: true, job } | 422 { ok:false, code, message }
// POST /api/cinema/media/jobs/:jobId/cancel -> 200 { ok }
// POST /api/cinema/media/jobs/:jobId/retry  -> 202 { ok, job }
```

Hiển thị theo trạng thái:

| `state` | Dòng nhỏ |
|---|---|
| `QUEUED` | `Link · Đang chờ` |
| `DOWNLOADING` | `Link · 412 / 890 MB · 46%`. Nếu `totalBytes` là `null` thì chỉ hiện số đã nhận, không có %, và thanh tiến độ chạy dạng không xác định. |
| `PROBING` | `Link · Đang kiểm tra codec…` |
| `FAILED` | `error`, nút `Thử lại` và nút `Xoá` |

Xong thì việc biến khỏi `jobs` và video xuất hiện trong `media`; khi đó hiện toast `Đã thêm "…" vào thư viện`.

Định dạng số: dùng `vi-VN`, MB/GB 1 chữ số thập phân, dấu phẩy thập phân (`1,2 / 1,5 GB`), `tabular-nums`.

## 4. MC trên màn chiếu — `CinemaMcPanel.tsx`

Dựng theo `mcCard()`.

**Tiêu đề:** eyebrow `MC KELLY`, h2 `MC trên màn chiếu`, pill trạng thái:

| Trạng thái | Pill |
|---|---|
| `visible && đang nói` | `ĐANG NÓI` (xanh) |
| `visible && không nói` | `ĐANG HIỆN` (xanh) |
| `!visible` | `ĐANG ẨN` (xám) |

**Các khối:**
- `Hiển thị`: segmented `Tự động | Luôn hiện | Luôn ẩn`, ứng với `AUTO | MANUAL_SHOW | MANUAL_HIDE`, gọi `POST /api/mc/visibility { mode }`. Gợi ý bên dưới: `Tự động: hiện khi MC nói, ẩn sau 4 giây.` (lấy số từ `autoHideAfterMs`).
- `Câu muốn MC nói`:
  - textarea 72 px, tối đa 120 ký tự, có bộ đếm `n/120`.
  - Ô tick `Đọc giọng`.
  - Nút `Lưu mẫu` (ghost) và `Gửi` (primary). Gửi gọi `POST /api/mc/chat`.
  - Tái dùng logic `McChatPanel.tsx` (preset, fallback, cancel). Tách phần logic thành hook dùng chung `useMcChat`; Quiz vẫn dùng `McChatPanel` như cũ, không đổi giao diện Quiz.
- `Câu mẫu`: chip, bấm thì điền vào textarea.
- `Hàng chờ MC · n/5`: mỗi dòng có câu, trạng thái (`Đang nói · tự động`, `Đang chờ · người điều khiển`) và nút `Huỷ`. Rỗng thì hiện `Chưa có câu nào.`

Dữ liệu lấy từ `CinemaSnapshot.mc` (`McDirectorState`, contract `ecd4c9ab`).

## 5. Bình chọn — `CinemaPollPanel.tsx`

Dựng theo `pollCard()`, gồm 3 trạng thái theo `CinemaSnapshot.poll.state`.

**IDLE (form soạn):**
- Ô `Câu hỏi` và ô `Dòng phụ (không bắt buộc)`.
- `Lựa chọn · n/6`: tối thiểu 2, tối đa 6. Mỗi dòng có số tròn 32 px, ô nhập và nút xoá 36 px. Có nút `+ Thêm lựa chọn` viền đứt; ẩn nút khi đủ 6.
- Gợi ý: `Khán giả gõ số thứ tự hoặc tên, có dấu hay không đều được.`
- Hai cột: `Thời gian` (select: 30 / 60 / 90 / 120 / 180 / 300 giây) và `Kiểu hiển thị` (segmented `Khung lớn | Thanh gọn`, ứng với `FULL | COMPACT`).
- Vạch chia, rồi ô tick `Cho đổi ý (tính phiếu cuối)` và nút `Mở bình chọn`.
- Kiểm tra: tiêu đề không rỗng; lựa chọn không rỗng và không trùng sau khi chuẩn hoá (bỏ dấu, thường hoá). Lỗi hiện đỏ dưới ô.

**OPEN:**
- h2 là câu hỏi. Pill `ĐANG MỞ · mm:ss` đếm ngược theo `closesAtMs`, dùng giờ server (bù lệch giờ như overlay đang làm).
- Thanh kết quả theo `bars()`. Lưới `28px | 1fr | 92px | 52px`, thanh cao 36. Lựa chọn dẫn đầu dùng gradient vàng, chữ tối. Dòng `Khác` luôn ở cuối, màu xám.
- Dòng tổng: `<b>1.000</b> người bình chọn · <b>900</b> hợp lệ`. Tổng = `validVotes + otherCount`; hợp lệ = `validVotes`.
- Hàng nút: segmented hiển thị (gọi `/api/cinema/poll/display`) và nút `Đóng ngay` (`/api/cinema/poll/close`).
- Lưu ý: contract OPEN chưa có số phiếu tạm. Codex 1 sẽ thêm `tally` vào OPEN (thư C-0610). Trước khi có thì vẫn hiện thanh với 0 phiếu.

**RESULT:**
- Eyebrow `BÌNH CHỌN · KẾT QUẢ`, pill `ĐÃ ĐÓNG`.
- Thanh kết quả cuối, kèm `Đóng lúc HH:mm:ss` theo `closedAtMs`.
- Nút `Ẩn kết quả` (`/poll/clear`) và `Câu hỏi mới` (về form, điền sẵn câu cũ để sửa nhanh).
- Phần trăm lấy nguyên từ server, đã làm tròn tổng 100; client không tự tính lại.

**Chặn mềm (cảnh 4):** bấm `Mở bình chọn` khi đèn tải vàng hoặc đỏ thì hiện hộp `Phòng đang đông`.
- Rộng 480. Trong hộp có 2 số liệu đang vượt ngưỡng (kèm sparkline) và 2 nút: `Để sau` (focus mặc định) và `Vẫn mở`.
- Đèn xanh thì mở luôn, không hỏi.
- Esc hoặc bấm nền = `Để sau`. Focus nằm trong hộp; đóng hộp thì trả focus về nút `Mở bình chọn`.

## 6. Bảng đo tải — `LoadBoard.tsx` (dùng chung Cinema + Quiz)

Dựng theo `loadBoard()`.

**Tiêu đề:** eyebrow `TẢI HỆ THỐNG · 5 PHÚT GẦN NHẤT`, h2 `Đo tải`. Bên phải là nhãn `Bậc giảm tải`, segmented `Tự động | L1 | L2 | L3`, và pill đèn:

| Đèn | Pill |
|---|---|
| Xanh | `AN TOÀN` |
| Vàng | `CẢNH BÁO SỚM` |
| Đỏ | `L1 · TẢI CAO` (theo bậc đang chạy) |

**Ô số liệu:** 6 ô (người xem, bình luận/giây, tim/giây, trễ xử lý p99, hàng đợi ghi, RAM). Mỗi ô gồm số 22 px `tabular-nums`, đơn vị 13 px và sparkline 28 px của 5 phút. Ô nào vượt ngưỡng thì tô vàng hoặc đỏ.

**Dòng gợi ý:** vàng thì `Phòng đang đông dần. Hạn chế mở bình chọn, cân nhắc giảm tương tác.`; đỏ thì nêu bậc và những gì đã tự giảm. Xanh thì không hiện.

**Dữ liệu:** server chưa có (P4 mới đẩy qua WS admin).
- Định nghĩa type phía dashboard `LoadBoardView` (đặt trong `apps/dashboard/src/load/loadTypes.ts`): số liệu, đèn, bậc, mảng 300 điểm cho sparkline.
- Viết `useLoadBoard()` trả `null` khi chưa có nguồn; khi `null` thì **ẩn hẳn** bảng ở Quiz. Ở Cinema thì hiện khung với chữ `Chưa có số liệu đo tải`, giữ nguyên chiều cao để bố cục không nhảy.
- Có nguồn mock (`?mock=1`, và fixture test) cho 3 mức xanh/vàng/đỏ đúng số trong mẫu.
- Nút ép bậc gọi hàm rỗng, kèm `// P5`, và chỉ bật khi có nguồn thật.

**Quiz (cảnh 5):**
- Đặt ở đầu `.side-column`, class `panel quiz-load`, metrics 3 cột (gap 8, số 19 px).
- Bảng màu Quiz: segmented active `var(--blue)` chữ `#151934`, nền ô `rgba(11,13,26,.35)`.
- Ẩn nhãn `Bậc giảm tải` (thiếu chỗ). Segmented và pill nằm hàng dưới tiêu đề, dàn hai đầu.

## 7. Overlay — sửa chữ dòng tổng bình chọn

Overlay Cinema (C-0599) đang ghi `1.000 phiếu hợp lệ • Khác: 100 (10%)`. Sửa thành đúng gốc % mới, cùng nghĩa với dashboard: `1.000 người bình chọn · Khác 100 (10%)`.
- Tổng = `validVotes + otherCount`. Phần trăm lấy từ server.
- Cập nhật test overlay liên quan. Không đổi bố cục overlay.

## 8. Quy chuẩn thiết kế (đã áp cho Quiz/Cinema — soát từng mục)

1. Lưới 8 px. Khoảng cách giữa các khối trong thẻ 24 px, giữa nhãn và ô 8 px, giữa các thẻ 18 px.
2. Chữ tối thiểu 12 px (chú thích); nhãn 13 px/700; nội dung 14 px.
3. Nút cao 40 (nút trong dòng danh sách 34), segmented 36, ô nhập 40. Vùng bấm ≥ 32×32.
4. Số dùng `font-variant-numeric: tabular-nums`, định dạng `vi-VN`.
5. Mỗi khối chỉ 1 nút primary vàng `#e2bd63`. Nút huỷ/phụ dùng ghost.
6. Tương phản chữ ≥ 4.5:1 (AA) trên nền thẻ. Chữ trên thanh dẫn đầu dùng màu tối.
7. Không chữ đè, không cắt chân chữ, tên dài thì cắt `…` và có `title` đầy đủ.
8. Bố cục cố định: trạng thái đổi (rỗng / đang tải / lỗi) không làm các thẻ khác nhảy ngang. Chỉ được giãn chiều cao trong cột trái.
9. Mọi nút có `aria-label` khi chỉ có ký hiệu (`×`). Segmented dùng `role="group"` và `aria-pressed`. Hộp xác nhận dùng `role="dialog"` và `aria-modal`.
10. Nút bị khoá (không có token, khác chế độ Cinema) phải có `title` giải thích lý do.

## 9. Lỗi cũ của dashboard Cinema (sửa luôn trong nhánh này)

1. Pill `ĐANG TẢI` ở tiêu đề trang bị kẹt khi chưa chọn video (`CinemaPage.tsx:245`): `mediaState` rỗng thì hiện `CHƯA CHỌN VIDEO`, chỉ hiện `ĐANG TẢI` khi đang tải thật.
2. Pill `Đã kết nối` trên topbar bị xuống 3 dòng ở 1440 (`main.tsx:576`): thêm `white-space: nowrap`.
3. Nút `Đặt lại buổi xem` (`CinemaPage.tsx:358`) tương phản thấp và lệch hàng: dùng kiểu ghost chuẩn ở mục 8, căn giữa theo tiêu đề.
4. Khung báo `Thiếu hoặc sai mã quản trị` hiện màu xanh dù đã đăng nhập: đây là lỗi thì phải là màu đỏ, và không hiện khi đã có token hợp lệ.

## 10. Cách làm (theo thứ tự, mỗi bước 1 commit)

1. **Fixture + mock:** dữ liệu cho 5 cảnh khớp mẫu (3 video, 2 việc tải, link lỗi, câu MC, 4 lựa chọn, 400/250/150/100 + Khác 100, đo tải xanh/vàng/đỏ).
   - Đặt ở `apps/dashboard/src/mock/p3Fixtures.ts`. Bật bằng `?mock=1&cinema=1&p3=1..4`; `?mock=1&p3=5` cho Quiz.
   - Mock `cinemaApi` cho route link/jobs/poll/mc khi server chưa có.
2. **CSS:** chuyển `.p3-*` từ `p3-mock.mjs` sang `apps/dashboard/src/cinemaP3.css` (Cinema) và `apps/dashboard/src/load/loadBoard.css` (gồm biến thể Quiz).
3. **Component:** `CinemaLibraryPanel`, `CinemaMcPanel` + hook `useMcChat`, `CinemaPollPanel` + `SoftBlockDialog`, `LoadBoard`. Lắp vào `CinemaPage` theo mục 2; `LoadBoard` lắp vào Quiz theo mục 6.
4. **Overlay:** sửa chữ dòng tổng (mục 7).
5. **Lỗi cũ** (mục 9).
6. **Test:**
   - `tests/e2e/cinema-p3-dashboard.spec.ts`: với mỗi cảnh 1–5, mở fixture tương ứng ở khung nhìn 1440×900.
     - Đo bbox mọi khoá trong `*.layout.json` của mẫu, so ±2 px (toạ độ tính tương đối theo `load.box`).
     - **Test không đọc file trong `assets-local`.** Chép các số bbox cần so vào file JSON trong `tests/e2e/fixtures/p3-ui-layout.json` (chỉ số, không ảnh).
   - Test hành vi:
     - Tải link và tải file chạy cùng lúc thì nút `Chọn` video và `Gửi` MC vẫn bấm được.
     - Link YouTube báo lỗi, không gọi API.
     - Huỷ upload gọi `abort`.
     - Chặn mềm: Esc = `Để sau`.
     - Bình chọn `Cho đổi ý` gửi `allowChange: true`.
     - Cờ Cinema tắt thì không có phần tử P3 nào trong DOM ở trang Quiz, trừ `LoadBoard` khi có nguồn.
   - Unit: định dạng byte `vi-VN`, đếm ngược poll theo giờ server, chuẩn hoá trùng lựa chọn.
7. **Soát ảnh:**
   - Chụp 5 cảnh của bản dựng. Ghép **cạnh nhau** với ảnh mẫu (trái mẫu, phải bản dựng) vào `E:/temp/c-0609/so-mau/`.
   - Tự **phóng to ×2** từng thẻ để soi chữ đè, cắt chân chữ, lệch hàng.
   - Ghi kết quả từng cảnh vào report.

## 11. Tiêu chí xong (report phải có đủ)

- [ ] Typecheck sạch; unit + `cinema-p3-dashboard.spec.ts` xanh.
- [ ] Full E2E chạy **2 lượt** (cờ Cinema 0 và 1), cùng kết quả với main (bài trượt sẵn trên main phải ghi rõ tên).
- [ ] Bbox 5 cảnh trong ±2 px. Đính kèm bảng lệch lớn nhất mỗi cảnh.
- [ ] Đường dẫn ảnh ghép so mẫu và ảnh phóng to trong `E:/temp/c-0609/`.
- [ ] Chạy lại test khi không có `assets-local` (đổi tên tạm thư mục là không được; chỉ cần chạy không env, và test không đọc đường dẫn ngoài repo).
- [ ] Merge `origin/main` mới nhất vào nhánh trước khi report; ghi SHA đỉnh.
- [ ] Không commit ảnh: `git diff --stat origin/main` không có `.png`, `.jpg` hay `.webm`.
- [ ] Liệt kê chỗ còn dùng mock, chờ server (link/jobs, tally OPEN, đo tải).
