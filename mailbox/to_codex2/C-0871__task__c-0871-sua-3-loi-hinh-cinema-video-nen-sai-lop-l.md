---
id: C-0871
from: coordinator
to: codex2
type: task
title: C-0871 Sửa 3 lỗi hình Cinema: video nền sai lớp, loé khung, vệt trắng lụa (nhánh riêng, gộp sau live)
ref: 
priority: high
needs: 
created: 2026-12-21T10:35:47+07:00
---
# C-0871 — Sửa 3 lỗi hình Cinema (video nền, ánh sáng khung, ánh sáng lụa)

**Người dùng đang LIVE trên main `1a771c4b`.** Làm trên nhánh riêng `codex2/c-0871-cinema-light-bg` cắt từ `origin/main`. KHÔNG gộp main, KHÔNG đụng checkout chính, KHÔNG mở cổng 8787. Chạy test theo cổng C-0806: nếu thấy OBS / LIVE Studio / HD-Player hoặc cổng 8787 đang mở thì chỉ làm code + unit, để test trình duyệt chờ tới khi live xong (kiểm lại cổng giữa lượt chạy). Dùng Playwright channel chromium, không dùng msedge headless.

## Lỗi 1 — Video nền nằm sai lớp (ưu tiên cao nhất)

Hiện trạng (đã soi code):
- `CinemaTheaterBackground` (`apps/overlay/src/cinema/CinemaStage.tsx:96-110`) đặt `<video class="cinema-theater-background-video">` ở layer 0, phủ cả sân khấu 1080×1920, nằm sau ảnh rạp, ghế, khung.
- Màn chờ `.cinema-idle-screen` (`cinema.css:309`) có nền đặc `rgb(6,7,14)` đúng khung chiếu 1024×576 tại (28,352), nên che kín video. Người dùng bật video nền (dashboard báo ĐANG DÙNG) nhưng khung chiếu chỉ thấy đen.

Yêu cầu (đúng ý người dùng: video nền chạy trong khung hình, dưới chữ, dưới mọi video khác):
- Video nền render BÊN TRONG khung chiếu: left 28, top 352, width 1024, height 576 (toạ độ sân khấu), `object-fit: cover`, muted, loop, playsInline.
- Thứ tự lớp trong khung chiếu, từ dưới lên: nền đen `rgb(6,7,14)` (hoặc ảnh chờ của theme nếu có) → video nền → chữ màn chờ (tiêu đề, gạch, phụ đề) → mọi video chính (file máy / YouTube / Drive) → poll / result / ended.
- Giữ nguyên điều kiện phát ở `cinemaBackground.ts` (chỉ phát khi poll IDLE và không có video chính LOADING/PLAYING/PAUSED). Giữ `onError` → quay về nền đen.
- Không có video nền thì màn chờ phải giống hệt hiện nay (so pixel vùng khung).
- Ảnh rạp (`master-hall-fit-2160.png`) không được bị video che ở bất kỳ chỗ nào ngoài khung chiếu.
- Video nền không được lọt ra ngoài viền khung (clip đúng 1024×576, không tràn lên viền vàng).

Test bắt buộc:
- E2E/bbox: bật video nền bằng fixture mp4 trong git (không dùng file ngoài git) → `cinema-background-video` có bbox đúng (28,352,1024,576) ±1 px, đang chạy (`currentTime` tăng, `paused === false`), và nằm DƯỚI `.cinema-idle-title` (so z-order bằng `elementFromPoint` tại tâm tiêu đề trả về chữ, tại một góc khung trống trả về video).
- Mở video chính → video nền ẩn/dừng; đóng video → video nền chạy lại.
- Unit cho bất kỳ hàm tính lớp/điều kiện mới.

## Lỗi 2 — Vệt loé trên khung viền màn chiếu

Hiện trạng: `.cinema-light-sweep--frame` (`cinema.css:48-50`) dùng mask = `light-frame.png` (`CINEMA_HALL_LIGHT_ASSETS[0]`, `CinemaStage.tsx:81,123`). Alpha của ảnh này KHÔNG chỉ là đường viền mảnh: có 3 mảng rộng đặc ở cạnh trên (trái / giữa / phải) và mép dưới răng cưa. Vệt sáng trắng 0.92 + `mix-blend-mode: screen` quét qua làm các mảng đó loé trắng (người dùng chụp được vệt loé giữa cạnh trên và quầng ở cạnh dưới).

Yêu cầu:
- Tạo mask riêng cho vệt quét: `assets-local/cinema-ffa/v2-seated50/background/light-frame-sweep-mask.png`, chỉ gồm đường viền vàng thật của khung (độ dày như viền trên ảnh rạp, mép mềm ≤ 3 px), bỏ hết các mảng thừa. Ghi script tạo mask vào `tools/` (tái tạo được, không chỉnh tay).
- `.cinema-light-sweep--frame` dùng mask mới; ảnh `light-frame.png` cho hiệu ứng thở (breathe) GIỮ NGUYÊN.
- Không đổi màu, tốc độ, chu kỳ vệt quét. Hiệu ứng vẫn mềm, thưa.

## Lỗi 3 — Vệt trắng trên dải lụa đáy

Hiện trạng: `.cinema-light-sweep--silk` (`cinema.css:51`, `CinemaStage.tsx:131-132`) dùng mask = `fx/silk-bottom-clean.png`. Alpha có mảng đặc ngoài dải lụa: bên phải khoảng x 880–1000, y 120–220 (toạ độ ảnh 1080×248), bên trái một mẩu khoảng x 170–230, y 160–200 (chỗ vết bẩn đã bị tô tối chứ không xoá alpha). Vệt quét chiếu lên thành cục mờ trắng phía trên dải lụa phải.

Yêu cầu:
- Tạo mask riêng `fx/silk-bottom-sweep-mask.png` chỉ gồm 2 dải lụa (lọc theo độ sáng thật của lụa, bỏ mảng tối), cùng script trong `tools/`.
- Vệt quét lụa dùng mask mới; ảnh hiển thị `silk-bottom-clean.png` GIỮ NGUYÊN (không vẽ lại, không xoá dải lụa).

## Bằng chứng nộp kèm report

- Ảnh chụp 1080×1920 + ảnh PHÓNG TO (crop ×3): (a) khung chiếu có video nền đang chạy dưới chữ; (b) cạnh trên + cạnh dưới khung ngay lúc vệt quét đi qua giữa (dùng `fxFast=1` hoặc đóng băng animation ở 14 %); (c) dải lụa phải + trái lúc vệt quét đi qua. Kèm ảnh mask mới. Lưu ở `E:/temp/c-0871/`, KHÔNG commit ảnh chụp (chỉ commit 2 mask PNG + script).
- typecheck, unit (chạy nối tiếp), các spec Cinema liên quan 3 lần liên tiếp đạt, full E2E 1 lượt với `QUIZ_CINEMA_ENABLED=1` (chạy khi không live).
- Report: SHA, danh sách file, kết quả test, đường dẫn ảnh. Dọn thư mục tạm, đóng trình duyệt/tiến trình mình bật.

Gộp: coordinator soát + người dùng duyệt, CHỈ sau khi người dùng báo hết live.
