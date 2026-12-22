---
id: C-0991
from: coordinator
to: codex1
type: task
title: den quay cai dat may chu tim nhip va video mau
ref: C-0991
priority: high
needs: 
created: 2026-12-22T23:44:42+07:00
---
Hai việc mới, người dùng đã duyệt. Làm theo thứ tự A → B → C.

## A. Cài đặt "Đèn quẩy" ở contract + server
Nhánh `codex1/c-0991-den-quay`, tách từ `codex1/c-0985-ghe-quay` @ `20c58307`. Lane `packages/*`, `apps/server/*`. **Push phần contract trước** rồi gửi note cho codex2.
- `CinemaHypeLedSettingsSchema` (strict), nằm ở `CinemaSnapshot.hypeLed` với `.default(DEFAULT_CINEMA_HYPE_LED)`:
  - `colorMode`: `AUTO | SINGLE | DUAL | PER_PERSON`, mặc định `AUTO`
  - `colorA`, `colorB`: `#rrggbb` chữ thường, mặc định `#ff2f9a`, `#12b8ff`
  - `pattern`: `AUTO | STEADY | BLINK | ALT | WAVE | TWINKLE`, mặc định `AUTO`
  - `speed`: `SLOW | NORMAL | FAST | TAP`, mặc định `NORMAL` (nhịp 900 / 600 / 400 ms)
  - `brightnessPercent`: 40–100, mặc định 100
  - `tap`: `{ periodMs: 400–1500, anchorServerMs } | null`, mặc định null; `speed=TAP` mà `tap=null` → 422
- `POST /api/cinema/hype/led`: patch + `commandId` + `expectedRevision`, cùng khuôn `setFx` (duplicate, STALE_REVISION, quyền). Lưu `setJsonSetting('cinema_hype_led')`; dữ liệu cũ hoặc hỏng → mặc định. Đổi được cả khi Quẩy đang tắt. Tắt/bật Quẩy hay đổi chế độ không xoá cài đặt.
- Khởi động lại server: giữ mọi cài đặt, riêng `tap` xoá và `speed` TAP về NORMAL (mốc nhịp cũ hết nghĩa).
- Test: từng trường, biên, trùng lệnh, stale, khởi động lại, snapshot cũ thiếu `hypeLed`.

## B. Bộ tìm nhịp (nguyên mẫu, CHƯA nối vào game)
`tools/analyze-beats.mjs`, không thêm thư viện: ffmpeg tách mono 22.050 Hz → spectral flux → ước lượng nhịp 70–180 BPM → bắt nhịp bằng quy hoạch động. Xuất JSON `{ bpm, confidence, beatsMs[], energy[] (mỗi 100 ms, 0–1, làm mượt), sections[] (LOW|MID|HIGH, tối thiểu 4 s) }`.
- Test tín hiệu tổng hợp 90/120/140 BPM có nhiễu: ≥ 95 % nhịp lệch ≤ 40 ms; không nhận gấp đôi hoặc một nửa. Im lặng hoặc không nhịp → `confidence` thấp, không lỗi.
- Ghi thời gian chạy và RAM với bài khoảng 5 phút. ffmpeg chạy ưu tiên thấp.
- MV thật: tệp cục bộ `data/cinema/media/` trong checkout chính, id bắt đầu `6e16ce57` (296,5 s, h264/aac). **Chỉ đọc, không copy cả tệp, không đưa tệp, tên tệp, ảnh hay kết quả vào git hoặc thư.** Kết quả để `E:/temp/c-0991/`. Xuất thêm `kiem-nhip.m4a`: tiếng MV + tiếng gõ ở từng nhịp, để coordinator và người dùng nghe kiểm.

## C. Video mẫu "đèn theo nhạc MV" (code vứt đi, không vào nhánh game)
Bắt đầu khi codex2 báo xong phép đo CPU của C-0990; trước đó không chạy việc nặng. Dùng worktree tạm từ nhánh codex2 mới nhất.
- 40 s, 1080×1920, 30 fps, H.264 + AAC, có tiếng MV: 15 s đoạn LOW hoặc MID nối liền 25 s vào đoạn HIGH, lấy liên tục từ một chỗ trong bài. 50 người, phòng tối 55 %, Quẩy bật.
- Theo nhạc: LOW sáng 55–70 %, đổi màu mỗi 8 nhịp, kiểu cùng màu; MID 70–85 %, mỗi 4 nhịp, xen kẽ; HIGH 100 %, mỗi 2 nhịp, sóng và nháy. Chuyển đoạn mượt 500 ms. Mỗi nhịp: sáng lên ≤ 60 ms, dịu dần tới nhịp sau, đáy ≥ 45 %.
- **Giới hạn chớp: không quá 2 lần/giây**; nhanh hơn 120 BPM thì nháy cách một nhịp.
- Dựng tất định: chụp từng khung overlay theo thời gian ảo, vùng màn chiếu để màu khoá, ffmpeg ghép MV thật vào sau. Không quay màn hình trực tiếp, để khung không rớt.
- Kiểm: 40 nhịp bất kỳ, đỉnh sáng lệch nhịp ≤ 1 khung (34 ms); đủ 1.200 khung. Xuất `E:/temp/c-0991/mau-den-theo-nhac.mp4` và ảnh ghép 12 khung.

Report sau A, và sau B+C. Cổng máy C-0806; Chromium, không Edge; dọn worktree và khung tạm khi xong. Chưa gộp main.
