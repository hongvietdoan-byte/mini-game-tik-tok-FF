# BRIEF P3 lõi — McDirector + CommentCounter (Codex 1, thư C-0607)

Nguồn: `docs/briefs/PLAN-loi-chung-quiz-cinema.md` mục 2, 3, 5 (P3), 6. P2 đã gộp main `29219b41`.
Nhánh: `codex1/c-0607-p3-core` từ `origin/main`. Làn: chỉ lõi server (`apps/server`, `packages/contracts`, `packages/persistence`, `packages/quiz-core`, `live-adapters`). **Không sửa `apps/overlay`, `apps/dashboard`** (làn Codex 2).

## 0. Nguyên tắc bắt buộc

- **Quiz không đổi hành vi.** Mọi thứ mới nằm sau cờ `QUIZ_CINEMA_ENABLED` (mặc định tắt), trừ phần tách nội bộ của Quiz, và phần đó phải chứng minh bằng golden (mục 5).
- Chỉ chạy nền/headless: không mở cửa sổ, không computer use, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật.
- Test nặng (full integration/E2E/bench) chỉ chạy khi CPU nền < 25 %; bench xếp vào khung 0:00–8:00.
- Không commit ảnh/artifact; artifact để ở `E:/temp/c-0607/`, xong thì dọn thư mục tạm.
- Test không được phụ thuộc dữ liệu ngoài git (chạy lại không đặt env `QUIZ_ASSETS_DIR`… trước khi report).
- Làm theo bước, **dừng ở cuối bước A chờ coordinator duyệt** rồi mới code B–E.

## Bước A — contract + note thiết kế (không code logic)

Gửi 1 note gồm: diff `packages/contracts` dự kiến (type + zod), danh sách route, schema bảng mới, cách Quiz uỷ quyền sang McDirector (file:dòng sẽ đổi). Coordinator duyệt rồi chuyển contract cho Codex 2 làm UI song song.

Những điểm coordinator đã chốt (không cần hỏi lại):

1. **McState** (additive, dùng chung):
   `{ visible: boolean; mode: 'AUTO' | 'MANUAL_SHOW' | 'MANUAL_HIDE'; text: string | null; pose: string; cueId: string | null; autoHideAfterMs: number }`.
   - `AUTO`: tự hiện khi MC bắt đầu nói, tự ẩn sau `autoHideAfterMs` (mặc định 4000) kể từ khi câu cuối kết thúc.
   - `MANUAL_SHOW`/`MANUAL_HIDE`: người điều khiển ép.
   - P3 chỉ cấp vào `CinemaSnapshot.mc` (mở rộng additive, giữ `visible` + `text` như hiện tại để overlay C-0599 không vỡ). Quiz giữ nguyên snapshot hiện tại. P4 mới gom WS.
2. **Sự kiện MC có namespace:** `eventKey: string`, dạng `quiz.*` / `cinema.*` (ví dụ `cinema.video.changed`, `cinema.poll.opened`, `cinema.poll.closed`, `cinema.likes.top`). Union cũ trong contracts giữ nguyên, ánh xạ sang `quiz.<tên cũ>` bằng hàm chuyển, không đổi dữ liệu Quiz đang lưu.
3. **CinemaPoll** (`CinemaSnapshot.poll`, mở rộng union đang chỉ có `IDLE`):
   - `{ state: 'OPEN', questionId, title, subtitle: string | null, options: { index: number; label: string }[], openedAtMs, closesAtMs, display: 'FULL' | 'COMPACT' }`
   - `{ state: 'RESULT', questionId, title, options: { index, label, votes, percent }[], validVotes, otherCount, otherPercent }`
   - `percent` tính trên `validVotes + otherCount` (khớp mẫu UI: "1.000 phiếu hợp lệ • Khác: 100 (10%)"). Làm tròn: tổng các % hiển thị = 100 (phương pháp phần dư lớn nhất).
4. **Route** (chỉ đăng ký khi cờ Cinema bật, guard admin như `/api/live/*`):
   - `POST /api/mc/chat`, `POST /api/mc/chat/:chatId/fallback`, `POST /api/mc/chat/:chatId/cancel`, `POST /api/mc/visibility` (`{ mode }`). Route Quiz cũ `/api/sessions/:id/mc-chat*` **giữ nguyên**, bên trong gọi McDirector.
   - `POST /api/cinema/poll/open` (`{ title, subtitle?, options: string[] (2–6), durationSec (10–600), allowChange: boolean, display }`), `POST /api/cinema/poll/close`, `POST /api/cinema/poll/display` (`{ display }`), `POST /api/cinema/poll/clear` (về IDLE).
5. **Bảng mới** (1 migration, additive):
   - `counter_questions(id, mode, title, options_json, allow_change, opened_at_ms, closes_at_ms, closed_at_ms, result_json)`.
   - `counter_votes(question_id, user_id, option_index INTEGER NULL, event_seq, received_at_ms, PRIMARY KEY(question_id, user_id))` — upsert, `option_index NULL` = "Khác".
   - `live_event_receipts(source, event_id, question_id, received_at_ms, PRIMARY KEY(source, event_id))` — chống trùng bền vững cho phiếu khi khôi phục.
   - Ghi qua worker comment hiện có theo lô; kết quả cuối ghi khi đóng câu hỏi.

## Bước B — CommentCounter (lõi chung, logic thuần + persistence)

File gợi ý: `packages/quiz-core/src/comment-counter.ts` (thuần, không I/O) + adapter ghi DB phía server.

- **Chuẩn hoá:** NFKC → trim → lowercase → bỏ dấu tiếng Việt (kể cả `đ→d`) → gộp khoảng trắng → bỏ dấu câu đầu/cuối.
- **So khớp theo thứ tự:** (1) đúng số thứ tự `"1".."N"` (cho phép `"#2"`, `"số 2"`); (2) trùng nhãn đã chuẩn hoá; (3) nhãn ≥ 5 ký tự: khoảng cách Damerau-Levenshtein ≤ 1 và chỉ khớp **duy nhất** 1 lựa chọn. Không khớp hoặc khớp ≥ 2 → "Khác".
- **Phiếu:** mỗi `userId` 1 phiếu. `allowChange=false` → phiếu hợp lệ đầu tiên giữ nguyên. `allowChange=true` → phiếu cuối theo thứ tự `sequence` của LiveSession. Bình luận "Khác" chỉ tính khi người đó chưa có phiếu hợp lệ; nếu sau đó họ bình chọn hợp lệ thì chuyển từ "Khác" sang lựa chọn.
- **Chống trùng:** `eventId` (nếu có) qua `live_event_receipts`; thiếu `eventId` thì không chặn (phiếu theo user đã đảm bảo 1 người 1 phiếu).
- **Chỉ nhận bình luận trong cửa sổ** `[openedAtMs, closesAtMs)` theo `receivedAtMs` tại biên server (như `decideComment` của Quiz).
- O(1) mỗi bình luận, đếm trong RAM. Phát snapshot ≤ 1 lần/giây (gom theo revision).
- **Khôi phục:** server tắt giữa lúc câu hỏi mở → khởi động lại đọc `counter_questions` đang mở + `counter_votes`, dựng lại số đếm, tiếp tục nhận phiếu đến `closesAtMs`.
- Cinema nhận bình luận qua `LiveSession` (không cần phiên Quiz). P3 **chưa** đưa CommentCounter vào UI Quiz; chỉ để API dùng lại được.

## Bước C — McDirector (tách khỏi `SessionRuntime`)

File gợi ý: `apps/server/src/mc/mc-director.ts`, app sở hữu 1 instance (giống LiveSession).

- **Một hàng đợi** cho mọi câu MC. Mức ưu tiên: `SYSTEM` (Quiz đọc câu hỏi, đếm ngược, công bố) > `OPERATOR` (người điều khiển gõ) > `AMBIENT` (câu tự động theo sự kiện Cinema).
- **Cắt ngang:** chỉ mức cao hơn được cắt mức thấp hơn, và chỉ khi item đang phát có `interruptible: true`. `SYSTEM` của Quiz không bao giờ bị cắt.
- **Policy theo chế độ** thay cho ràng buộc state Quiz trong `sendMcChat`: mỗi chế độ khai báo `canSpeak(priority, now)`. Quiz giữ đúng luật hiện tại (lúc nào được chen giọng). Cinema: luôn được nói, trừ khi đang phát `SYSTEM`.
- Chuyển `voiceTailAtMs`, `countdownVoiceTailAtMs`, `mcChatQueue`, `pumpMcChatQueue`, `trackSystemVoice` từ `runtime.ts` sang McDirector. `SessionRuntime` gọi qua interface, không tự giữ trạng thái giọng.
- Giữ nguyên giới hạn hiện có: hàng đợi đầy, kiểm an toàn chữ, tạo giọng quá 40 s → lỗi + "Chỉ hiện chữ", preset MC chat.
- Câu MC tự động Cinema: bộ câu đăng ký theo `eventKey` `cinema.*`, mỗi key có danh sách câu + cooldown (mặc định 20 s/key) để không lặp dồn dập.

## Bước D — nối Cinema

- `CinemaRuntime`: poll `IDLE → OPEN → RESULT → IDLE` theo route mục A.4. Đóng tự động khi tới `closesAtMs`.
- `CinemaSnapshot.mc` lấy từ McDirector. Phát câu MC tự động khi mở/đóng poll, đổi video.
- Khi Quiz đang mở phiên và Cinema bật: mỗi bên dùng policy riêng nhưng chung 1 hàng đợi giọng (không 2 giọng chồng nhau).

## Bước E — sửa 2 điểm ghi nhận từ P2 (C-0606)

1. Cờ Cinema tắt + không có Quiz `OPEN` + tạo phiên với kênh khác: tự ngắt nguồn cũ và tạo nguồn mới thay vì trả 409 `LIVE_SOURCE_IN_USE`. Cờ bật thì giữ 409 như hiện tại.
2. `LiveSession`: không tạo envelope/không phát kênh khi kênh đó không có listener (ví dụ kênh comment lẻ khi Quiz chỉ nghe batch).

## 5. Số đo và tiêu chí xong

| Hạng mục | Tiêu chí |
|---|---|
| Quiz không đổi | Golden 43 sự kiện SHA giống main. **Thêm golden giọng:** 1 vòng MOCK có đọc câu hỏi + 2 câu MC chat, ghi `startsAtServerMs`/thứ tự cue; SHA giống main. |
| Đếm phiếu đúng | Oracle test: 100.000 bình luận ngẫu nhiên (20.000 user, trùng eventId 5 %, đổi ý, sai chính tả, không dấu, ngoài cửa sổ) → số đếm khớp oracle tuyệt đối, cả `allowChange` true/false. |
| Khôi phục | Integration: mở poll, nhận 10.000 phiếu, tắt app giữa chừng (không flush tay), mở lại → số đếm = số phiếu đã ghi; nhận tiếp đến hết giờ; kết quả cuối khớp oracle. Gửi lại cùng eventId sau khôi phục không bị đếm 2 lần. |
| Hiệu năng đếm | Unit bench: 1 triệu bình luận qua CommentCounter (không DB) < 1 s; snapshot phát ≤ 1 lần/giây. |
| McDirector | Unit: ưu tiên, cắt ngang (chỉ interruptible), SYSTEM không bị cắt, policy Quiz giữ đúng luật cũ, AUTO hiện/ẩn sau 4 s, MANUAL ép, cooldown câu tự động. Câu OPERATOR phát ≤ 3 s khi hàng đợi trống (dùng giọng giả lập). |
| Route | Cờ 0: các route mới 404. Cờ 1: thiếu admin 401; input sai 400; mở poll khi đang OPEN → 409. |
| Test chung | typecheck; unit + integration đầy đủ; **full E2E 2 lượt** (cờ 0 và cờ 1), bài trượt nào cũng phải chỉ ra là đã trượt trên main. |
| Bench | Khung 0:00–8:00: bench 5k main vs nhánh (như C-0602, không NOISY, chênh ≤ 10 %). Thêm 1 lượt cờ 1 có poll mở suốt vòng: report số bình luận gửi vào vs số đếm được. |
| Bundle | `web_build.py ensure` + `server_build.py ensure`, chạy `apps/server/dist/main.js` cờ 0/1 (cổng phụ, thư mục dữ liệu tạm trên E:), gọi thử route poll + mc. |

## 6. Ca biên phải có test

- Poll 2 lựa chọn nhãn gần giống nhau (`"Bác Gấu"` / `"Bác Gâu"`) → sai 1 ký tự khớp cả 2 → "Khác", không đoán.
- Nhãn là số (`"2025"`) vs số thứ tự (`"2"`): số thứ tự chỉ khớp khi cả chuỗi là số trong `1..N`.
- Người dùng bình luận "Khác" rồi bình chọn hợp lệ; bình chọn hợp lệ rồi bình luận rác (không đổi phiếu).
- Bình luận đúng mốc `closesAtMs` (loại, end-exclusive); đóng tay trước hạn.
- 0 phiếu → `percent` toàn 0, không chia cho 0.
- Đổi chế độ Quiz ↔ Cinema khi đang có câu MC phát và poll đang mở.

## 7. Gộp main và report

- Merge `origin/main` mới nhất vào nhánh trước khi report, chạy lại test sau merge.
- Mỗi bước B–E: commit riêng. Push nhánh. 1 report cuối (kèm bảng số đo mục 5, đường dẫn artifact). Ghi heartbeat khi chạy test nặng.
- Gộp main chỉ khi người dùng duyệt, lúc không live.
