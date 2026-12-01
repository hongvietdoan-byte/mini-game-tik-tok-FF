# PLAN — Lõi chung Quiz + Cinema (ĐÃ DUYỆT 01/12/2026)

Mục tiêu: tính năng và tối ưu chỉ xây **một lần** trong lõi chung; Quiz và Cinema là hai "chế độ" cắm vào lõi. Hai Codex không cùng sửa một vấn đề, không cùng sửa một file nóng.

Thay thế bản `DRAFT-cinema-20k.md` (các mục của bản đó đã gộp vào Phase 5 bên dưới).

---

## 1. Hiện trạng (đã soi code)

- `apps/server/src/runtime.ts` (`SessionRuntime`, 4.387 dòng) ôm hết: nhận bình luận, chống trùng, khán giả/chibi, hàng đợi MC chat, lịch giọng MC, phát trạng thái. Mọi thứ gắn với state Quiz (LOBBY/QUESTION/ANSWER/REVEAL…).
- Cinema (nhánh `codex2/c-cinema-seated50`, chậm main 298 commit) **ký sinh** vào phiên Quiz: tim chỉ được nối khi có phiên Quiz mở; trạng thái Cinema nhét vào snapshot Quiz; overlay Cinema hỏi HTTP mỗi 0,5 s → đang có **2 giao thức song song**.
- Cinema **chưa có**: MC hiển thị (`mc.visible` luôn false), giọng MC, MC chat của người điều khiển, nhận bình luận, đếm bình luận/poll.
- Cinema **đã dùng lại đúng**: bộ lọc tên (`name-filter` + `evaluateTransient`), theme (mở rộng thêm token Cinema).
- File nóng cả 2 nhánh cùng sửa: `app.ts`, `runtime.ts`, `persistence/index.ts`, `contracts/index.ts`, `live-adapters/tiktok.ts`.

## 2. Bảng tính năng: dùng chung / tách ra / xây mới

| Tính năng | Hiện ở Quiz | Hướng | Ghi chú định hướng |
|---|---|---|---|
| Kết nối TikTok, nhận bình luận, chống trùng `eventId` | `live-adapters/tiktok.ts`, RT:2755, RT:2825 | **TÁCH** ra `LiveSession` | Vòng đời phiên live độc lập với game. Quiz và Cinema đều nhận sự kiện từ đây. |
| Nhận tim | Chỉ có trên nhánh Cinema | **ĐƯA VỀ** `live-adapters` + `LiveSession` | Tim là sự kiện chung của phiên live, không thuộc riêng Cinema. |
| Ghi bình luận qua worker (tối ưu 20k) | nhánh `codex1/c-worker-default` | **DÙNG CHUNG** sau khi gộp | Cinema tự hưởng khi đi qua `LiveSession`. |
| Người chơi + gán chibi | `audience.ts`, `audience-engine` | **TÁCH** thành dịch vụ `Audience` | Có cache RAM player → chibi (bỏ truy vấn quét bảng `latestCharacterOf`). |
| Lọc tên / kiểm tên người chơi | `name-filter`, `name-filter-store.ts` | **DÙNG CHUNG** (đã chung) | Thêm: lọc lười cho người chỉ thả tim (chỉ lọc khi được lên ghế/lên màn). |
| Giọng MC (TTS, cache, từ điển phát âm Anh) | `server/src/voice/*` | **DÙNG CHUNG** (đã gần chung) | Không đổi. |
| Lịch phát giọng + hàng đợi + nhường giọng | RT:2148, RT:2176, `voiceTailAtMs` | **TÁCH** thành `McDirector` | Một hàng đợi duy nhất cho mọi câu MC (hệ thống + người điều khiển), có mức ưu tiên và cắt ngang. |
| Người điều khiển gõ câu → MC nói | `McChatPanel.tsx`, route `mc-chat`, RT:1790–1927 | **TÁCH** vào `McDirector` | Bỏ ràng buộc state Quiz (RT:1878): mỗi chế độ khai báo "lúc nào được chen giọng". Dashboard Cinema dùng lại nguyên panel. |
| MC hiện/ẩn linh hoạt | Không có (MC luôn hiện theo scene) | **XÂY MỚI trong lõi** | `McDirector` giữ `visible` + vị trí + tư thế; người điều khiển bật/tắt, hoặc tự hiện khi MC nói rồi ẩn sau N giây. Dùng cho cả Quiz. |
| Nhân vật MC trên overlay | `McSequence` (chung), `McKelly` (gắn snapshot Quiz) | **TÁCH** component `McLayer` chung | Nhận `mc` state chung (visible, pose, bubble, voice cue), không nhận `PublicSnapshot`. |
| Câu MC tự động theo sự kiện | Union cố định trong contracts :178–203 | **MỞ RỘNG** | Đổi sang `eventKey` dạng chuỗi có namespace (`quiz.*`, `cinema.*`); mỗi chế độ đăng ký bộ câu riêng. Cinema: đổi video, mở/đóng câu hỏi đo lường, top tim. |
| Đếm bình luận cho câu hỏi đo lường | Quiz có chấm đáp án (gắn ANSWER) | **XÂY MỚI trong lõi: `CommentCounter`** | Xem mục 3. Quiz dùng lại cho câu hỏi khảo sát; Cinema dùng cho poll/đo lường. |
| Trạng thái gửi xuống màn hình (WS) | `PublicSnapshot` Quiz | **TÁCH**: 1 kênh WS, phần chung + phần riêng theo chế độ | `{ live, mc, counter, mode: 'QUIZ'|'CINEMA', quiz?, cinema? }`. Bỏ HTTP poll của Cinema. |
| Theme | `theme-store.ts` | **DÙNG CHUNG** (đã chung) | Giữ cách Cinema đang mở rộng token. |
| Preflight / khôi phục sau tắt server / backup | Xoay quanh phiên Quiz | **TÁCH** phần phiên live ra `LiveSession` | Cinema cũng khôi phục được sau tắt server (video đang phát, câu hỏi đo lường đang mở, đếm phiếu). |
| Danh hiệu, ngai vàng, xếp hạng điểm | `quiz-core` | **RIÊNG QUIZ** | Không đụng. |
| Video, xếp ghế theo tim, bố cục 50 ghế | `cinema-core`, overlay cinema | **RIÊNG CINEMA** | Không đụng lõi. |
| Bench | Bench Quiz | **MỞ RỘNG** chung | Producer có chế độ Cinema (tim + bình luận + phiếu). |

## 3. `CommentCounter` — đếm bình luận cho câu hỏi đo lường (lõi chung)

- Người điều khiển mở câu hỏi: danh sách lựa chọn (tên KOL, số thứ tự…), thời gian mở, có cho đổi ý không.
- So khớp: không phân biệt hoa/thường, có dấu/không dấu, gõ số thứ tự hoặc gõ tên, sai nhẹ (dùng chung bộ chuẩn hoá đáp án của Quiz nếu có).
- **Chính xác tuyệt đối trên những bình luận server nhận được:** mỗi người 1 phiếu; cho đổi ý thì tính lựa chọn cuối; không mất, không trùng (chống trùng theo `eventId` + `userId`).
- Đếm trong RAM, O(1) mỗi bình luận. Màn hình cập nhật ≤ 1 lần/giây. Ghi DB: từng phiếu đi qua worker theo lô (để tra lại), kết quả cuối ghi khi đóng câu hỏi.
- Khôi phục được sau tắt server giữa chừng (đọc lại phiếu đã ghi).
- Lưu ý thật: ở lượng người xem rất lớn, TikTok có thể không gửi đủ mọi bình luận về cho ứng dụng (chưa chắc, cần đo). "Chính xác" nghĩa là đúng với những gì server nhận được; report bench phải ghi số bình luận gửi vào vs số đếm được.

## 4. Phương án dự phòng khi vượt ngưỡng (Cinema có thể > 20k)

Nguyên tắc (người dùng chốt 01/12): **khi quá đông, ưu tiên trải nghiệm mượt của Cinema** (video, MC, giọng, hình không giật). Giảm việc đếm tim và việc sắp xếp lại vị trí ghế: người vào sau hiểu là phòng đã quá đông và tim không nhiều bằng người đến trước, nên ghế giữ ổn định cho người đến trước. Thứ tự ưu tiên giữ: (1) video + MC + giọng mượt → (2) đếm phiếu câu hỏi đo lường (vẫn đúng, chỉ chậm hiển thị) → (3) ghi lịch sử bình luận → (4) đếm tim + xếp lại ghế → (5) chibi/tên người mới vào.

| Bậc | Kích hoạt (tự động theo số đo, hoặc người điều khiển bấm) | Hành động |
|---|---|---|
| L0 Bình thường | — | Như thiết kế. |
| L1 Tải cao | event-loop p99 > 50 ms trong 30 s, hoặc hàng đợi ghi > 2 s | Xếp ghế theo tim 10 s/lần (thay 5 s); người mới thả tim chỉ được cộng vào hàng chờ, chưa xét lên ghế; màn hình cập nhật đếm phiếu 2 s/lần; tạm dừng gán chibi cho người mới. |
| L2 Quá tải | event-loop p99 > 80 ms, hoặc hàng đợi ghi > 5 s | **Đóng băng ghế**: giữ nguyên người đang ngồi, ngừng xếp lại; tim của người chưa có trong danh sách bị bỏ qua ngay ở cửa vào, người đã có chỉ cộng dồn; bỏ ghi lịch sử bình luận không liên quan câu hỏi đang mở (chỉ đếm số lượng); tắt lọc tên cho người không lên màn. |
| L3 Khẩn cấp | event-loop stall > 200 ms lặp lại, hoặc RAM vượt ngưỡng | Chỉ còn: video + MC + giọng + đếm phiếu câu hỏi đang mở (hiển thị 3–5 s/lần). Bỏ toàn bộ tim; bình luận ngoài câu hỏi bỏ qua ngay ở cửa vào. Dashboard hiện cảnh báo đỏ. |

- Mỗi bậc **tự trở về** khi số đo ổn định 60 s; có nút ép bậc trên dashboard.
- Mặc định tắt ở lần gộp đầu, bật sau khi bench chứng minh (quy tắc an toàn live).
- Bench bắt buộc: chạy 5k, 20k, **50k (mốc cao nhất, người dùng chốt)**; chứng minh mỗi bậc kích hoạt đúng, video/MC không giật ở mọi bậc, đếm phiếu vẫn đúng ở L3. Vượt 50k thì dựa vào các bậc giảm tải, không bench thêm.
- Dự phòng xa hơn (chỉ ghi nhận, chưa làm): tách nhận bình luận sang tiến trình riêng nếu 1 tiến trình Node không đủ.

## 4b. Bảng đo tải trên dashboard (lõi chung, cả Quiz và Cinema) — người dùng yêu cầu 01/12

Mục đích: người điều khiển thấy sớm nguy cơ quá tải để tự hạn chế việc nặng (ví dụ không mở câu hỏi khảo sát khi quá đông).

- **Số liệu hiển thị (cập nhật 1 s/lần qua kênh admin WS):** số người đang xem (TikTok báo), bình luận/giây, tim/giây, độ trễ event-loop p99 (30 s gần nhất), độ trễ hàng đợi ghi bình luận, RAM server, bậc giảm tải hiện tại L0–L3.
- **Đèn 3 màu:** xanh (an toàn) → vàng (**cảnh báo sớm**, ở khoảng 70 % ngưỡng L1) → đỏ (đang ở L1 trở lên). Có biểu đồ nhỏ 5 phút gần nhất để thấy xu hướng tăng.
- **Gợi ý hành động theo màu:** vàng → "Hạn chế mở câu hỏi khảo sát, cân nhắc giảm tương tác"; đỏ → nêu rõ bậc đang chạy và những gì đã tự giảm.
- **Chặn mềm:** khi bấm mở câu hỏi đo lường lúc đèn vàng/đỏ thì hiện hộp xác nhận kèm số liệu hiện tại; người điều khiển vẫn được mở nếu muốn.
- Nút ép bậc giảm tải (mục 4) đặt ngay trong bảng này.
- Ghi lại số liệu theo phút vào log để xem lại sau buổi live.

Phân việc: số liệu phía server do C1 làm trong P2 (LiveSession đếm sự kiện) và P4 (đẩy qua WS admin); giao diện bảng do C2 làm song song ở P3 theo contract; nối bậc L0–L3 và chặn mềm ở P5.

## 5. Các phase và phân làn (tránh 2 Codex sửa trùng)

Quy tắc phân làn: **Codex 1 = lõi server** (`runtime.ts`, `app.ts`, `persistence`, `contracts`, `live-adapters`, voice). **Codex 2 = giao diện** (`apps/overlay`, `apps/dashboard`) và chỉ đọc lõi. Mỗi phase lõi phải **không đổi hành vi Quiz**, chứng minh bằng: full test + E2E 2 lượt + bench 5k ra số tương đương trước khi tách.

| Phase | Làn | Việc | Điều kiện xong |
|---|---|---|---|
| P0 | C1 | Xong C-0499/C-0502, gộp worker vào main (lúc không live). | Bench đạt, người dùng duyệt gộp. |
| P0 | C2 | Xong C-0500 (giao diện Cinema 50 ghế), merge main vào nhánh cinema. | Bbox ≤ 2 px, người dùng duyệt mẫu. |
| P1 | C1 | **Đưa Cinema vào main**, chế độ Cinema ẩn mặc định (Quiz không đổi). Từ đây chỉ còn 1 trục code. | Quiz full test + E2E như cũ; bật Cinema chạy được như nhánh. |
| P2 | C1 | Tách `LiveSession` (kết nối, bình luận, tim, chống trùng, ghi worker) + `Audience` (người chơi, chibi cache RAM) ra khỏi `SessionRuntime`. | Quiz không đổi hành vi; Cinema nhận bình luận + tim không cần phiên Quiz. |
| P3 | C1 | Tách `McDirector` (hàng đợi giọng, MC chat, hiện/ẩn, sự kiện có namespace) + `CommentCounter`. API/contract chốt trước, gửi C2. | Quiz MC như cũ; test hàng đợi/ưu tiên/cắt ngang; test đếm phiếu chính xác. |
| P3 | C2 (song song, chỉ UI) | `McLayer` chung trên overlay (dùng cho cả Quiz và Cinema), nút hiện/ẩn MC, panel MC chat + panel câu hỏi đo lường trong dashboard Cinema, **bảng đo tải (mục 4b)** — code theo contract P3, dùng mock. | Bbox/ảnh so mẫu; không sửa file lõi. |
| P4 | C1 | 1 kênh WS chung (`live`/`mc`/`counter` + phần theo chế độ); bỏ HTTP poll Cinema. | Snapshot Cinema ~50 ghế, không kèm dữ liệu admin; gom theo revision. |
| P5 | C1 | Tối ưu riêng Cinema (index chibi, lọc tên lười, xếp ghế 1 lần, trần danh sách tim, bỏ phát lặp…) + bench Cinema + các bậc dự phòng L1–L3. | Ngưỡng ở mục 6; bench 5k/20k/50k. |
| P6 | C2 | Nối UI vào dữ liệu thật, E2E Cinema 2 lượt + đổi Quiz ↔ Cinema giữa chừng. | Người dùng xem bản chạy thật. |

Mỗi phase là 1 brief riêng, đủ 6 mục (số đo, ca biên, E2E, không commit ảnh, dọn tiến trình, gộp main), gửi khi phase trước xong.

## 6. Ngưỡng đạt chung (cả 2 chế độ)

- Event-loop max < 100 ms, 0 stall ở mức tải mục tiêu.
- Bình luận: commitLag p99 < 1,5 s / max < 2 s; không mất, không trùng.
- Đếm phiếu: đúng tuyệt đối so với bình luận server nhận; màn hình ≤ 1 s (L0).
- Ghế theo tim: ≤ 5–10 s.
- MC: câu người điều khiển gõ phát ra trong ≤ 3 s khi hàng đợi trống (giữ thông số hiện có của Quiz nếu đã chốt).
- Bộ nhớ không tăng mãi trong lượt 2 giờ.

## 7. Quyết định của người dùng (01/12/2026)

1. Đồng ý đưa Cinema vào main ở P1, ẩn mặc định.
2. Đồng ý tách lõi trước (P2–P4), tối ưu Cinema sau (P5). Khi quá đông: ưu tiên trải nghiệm mượt, giảm đếm tim và xếp lại ghế; người đến trước giữ ghế.
3. Mốc tải cao nhất để bench: 50k. Vượt mốc thì hệ thống tự giảm tải theo thứ tự ưu tiên ở mục 4.
4. Khi quá đông người điều khiển sẽ tự hạn chế câu hỏi khảo sát → thêm bảng đo tải cảnh báo sớm trên dashboard (mục 4b).
