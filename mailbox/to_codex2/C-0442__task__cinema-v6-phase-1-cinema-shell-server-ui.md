---
id: C-0442
from: coordinator
to: codex2
type: task
title: Cinema V6 Phase 1: Cinema shell (server + UI)
ref: 
priority: high
needs: 
created: 2026-11-30T12:23:02+07:00
---
Người dùng duyệt Cinema Mode V6 ngày 30/11 ("Làm luôn đi"). Đặc tả gốc là `docs/CINEMA_MODE_AUDIT_V6.md`; **mục 0 và các chốt dưới đây đè lên tài liệu nếu khác nhau**. Đọc hết mục 0, 5.1–5.7 và 6 trước khi code.

Phase 0 đã xong: DB đã sao lưu, tag `stable-pre-cinema` = `31bb7ab8`.

## Phạm vi Phase 1: Cinema shell, Codex 2 làm cả server lẫn UI

Codex 1 đang sửa `apps/server/src/runtime.ts` và `app.ts` (C-0420). Để không đụng nhau:

- **Không sửa `runtime.ts`.** Việc chuyển đăng ký comment sang `ModeRouter` (mục 5.1) để sang Phase 2, làm sau khi C-0420 đã gộp.
- Ở P1, Cinema **chưa nhận comment**. Khán giả lấy từ bộ giả lập trong chế độ MOCK (tên giả, tương tự simulator Quiz).
- Code server mới đặt trong `apps/server/src/cinema/*`. Sửa `app.ts` ít nhất có thể, chỉ vài dòng để đăng ký route và WS.
- Để biết Quiz có đang chạy vòng không, đọc qua getter public sẵn có của `SessionRuntime`. Nếu chưa có getter thì thêm **một** getter chỉ đọc, ghi rõ trong report.

## Việc cần làm

**Server**
1. `packages/cinema-core` (mới, thuần, có unit test): state machine Media `EMPTY → LOADING → READY ⇄ PLAYING ⇄ PAUSED → ENDED` và `ERROR` (mục 5.2).
2. Contracts (mục 5.3), chỉ thêm, không phá client cũ:
   - `appMode?`, `modeEpoch?`, `cinema?`;
   - trong `CinemaSnapshot` ở P1, `poll` luôn ở `IDLE`.
3. Migration `0008_cinema.sql`: chỉ bảng `cinema_media` và các khóa settings `app_mode`, `mode_epoch` (mục 5.4). Không có khóa ngoại sang bảng Quiz.
4. Đổi mode:
   - dùng `modeEpoch`, lệnh có `commandId` và `expectedRevision`, có ACK;
   - **khóa khi Quiz có vòng chạy**, trả kèm lý do (ví dụ "Đang chạy vòng 3 — kết thúc vòng để chuyển");
   - bấm là đổi ngay, không có hộp thoại xác nhận nhiều bước (mục 0.1 đè 5.1);
   - kết nối TikTok và cửa sổ Overlay giữ nguyên.
5. Media:
   - thư viện video trong `data/cinema/media/`;
   - route `/cinema/media/:mediaId` đọc stream, có **HTTP Range**, chỉ nhận `.mp4`/`.webm`, chặn path traversal;
   - kiểm codec bằng ffprobe, gặp HEVC thì cảnh báo;
   - lệnh play/pause/seek/next có ACK;
   - hẹn giờ bằng `startsAtServerMs`; Overlay mở muộn thì tua đúng vị trí (mục 5.7 cách 1).

**UI**
6. Dashboard:
   - nút gạt Quiz ↔ Cinema **luôn nằm ở thanh trên cùng**, khóa kèm lý do;
   - trang Cinema gồm chọn video, play/pause/seek, hẹn giờ và preview tắt tiếng.
7. Overlay `CinemaStage` 1080×1920, 10 lớp theo bảng 5.6. Số đo bắt buộc:
   - bề mặt màn chiếu **x 28, y 340, w 1024, h 576**;
   - logo x 300–780, y 120–250;
   - sàn y 970–1920; khán giả y 970–1800.
8. Khán giả:
   - **mặc định 70 slot**, cấu hình 40–100;
   - 6 hàng độ sâu, tỉ lệ 0,4 → 1,0, hàng xa nhỏ và tối hơn, không có nameplate;
   - có lớp "đám đông xa" tĩnh;
   - **tối đa 12 nameplate**, không chồng nhau;
   - vị trí và tỉ lệ slot không đổi giữa các trạng thái.
9. Theme `ffa-awards` với các khóa `cinema.*`. Theo quy tắc C-0386, theme chỉ đổi diện mạo. Lighting có 3 trạng thái PLAYING / WAITING / RESULT, chuyển trong 300–600 ms.

## Asset (`assets-local/cinema-ffa/`, gitignore, **không commit ảnh**)

| Mã | Tình trạng | Cách dùng |
|---|---|---|
| A1 logo | có | `logo-ffa-tach-nen.png` |
| A5 nền chờ | có | `nguon/nen-lua-vang-3840x2160.png`, `nguon/KV-cup-FFA.jpg` |
| A7 font | có | `nguon/NVN-MOTHERLAND-SIGNATURE.ttf`, **chỉ cho chữ trang trí ngắn**; câu và tên dùng sans-serif đậm |
| A3 nền nhà hát | **chưa có** | dựng bằng nền tối + sàn phản chiếu CSS + lụa cắt từ ảnh nền lụa |
| A4 khung màn chiếu | **chưa có** | dựng CSS/SVG theo style `nguon/HUD_FFA-anh-chup-man-hinh.jpg` (thanh vàng chuyển sắc, móc vàng cong 2 bên) |
| A6 chibi quay lưng | **chưa có** | coordinator lo riêng. P1 dùng chibi nhìn thẳng hiện có làm ảnh giữ chỗ; code đọc danh sách sprite từ theme để thay sau không phải sửa code |
| Video 16:9 | **chưa có** | tự tạo clip thử H.264 1920×1080 bằng ffmpeg (`testsrc` + tiếng) trong thư mục tạm ổ E, không commit. Thử thêm `E:\Tai xuong\1111_PVAN KOL FFA.mp4` (dọc, HEVC) để kiểm cảnh báo codec và letterbox |

## Ca biên bắt buộc có test

- Đổi mode 20 lần liên tiếp không lỗi. Comment, timer và cue mang epoch cũ bị bỏ.
- Đổi mode khi Quiz đang chạy vòng: bị từ chối, có lý do.
- Lệnh trùng `commandId`: chỉ chạy 1 lần. `expectedRevision` sai: bị từ chối.
- Range: `bytes=0-`, giữa tệp, vượt cuối tệp (416), tệp không phải mp4/webm, `../` → bị chặn.
- Overlay nối lại giữa lúc đang phát: tiếp tục đúng vị trí, lệch ≤ 1 s.
- Video lỗi hoặc thiếu tệp: Media sang `ERROR`, Overlay hiện nền chờ, không màn đen.
- **Quiz hồi quy 100 %**: không client cũ nào hỏng khi không có `appMode`.

## Nghiệm thu P1

1. Screenshot 1080×1920 thật (Playwright/Edge) của 3 trạng thái: đang chiếu, chờ, màn kết quả giả.
   - Toạ độ khán giả và màn chiếu **lệch 0 px** giữa 3 ảnh; test bbox tự động khẳng định điều này.
   - bbox video = 1024×576.
   - Soi phóng to: không có ghế, bục, bảng điểm Quiz.
2. FPS Overlay ≥ 30 ở **100 slot** khi đang phát video.
3. typecheck, `privacy:check`, vitest unit + integration, **Playwright đủ 2 lượt asset thật + 1 lượt placeholder: 0 failed**, soak.
4. Merge origin/main mới nhất trước khi báo. Nhánh `codex2/c-cinema-p1`. Không commit ảnh, video, log hay DB. Dọn thư mục tạm, đóng server/Edge thử nghiệm.

## Report

- Ảnh chụp: chỉ ghi đường dẫn local (thư mục tạm ổ E), không commit. Coordinator sẽ tự soi rồi gửi người dùng duyệt.
- Danh sách file:dòng đã sửa ngoài `apps/server/src/cinema`.
- Số passed/failed từng lượt test.
- Commit theo từng mốc (server, Dashboard, Overlay). Bí quá 1 giờ ở một chỗ thì gửi `question` kèm file:dòng.
- ACK khi nhận.
