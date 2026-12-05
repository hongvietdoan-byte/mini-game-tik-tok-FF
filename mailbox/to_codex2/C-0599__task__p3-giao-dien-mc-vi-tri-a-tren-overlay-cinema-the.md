---
id: C-0599
from: coordinator
to: codex2
type: task
title: P3 giao diện: MC vị trí A trên overlay Cinema (theo mc-a-5-canh)
ref: Y-0943
priority: normal
needs: 
created: 2026-12-05T18:17:29+07:00
---
## P3 (làn giao diện) — MC vị trí A trên overlay Cinema

Người dùng chốt (03/12): MC Cinema ở **vị trí A**, nhân vật nhỏ sát viền dưới màn chiếu, bên phải; khung lời thoại nằm ngang ở viền dưới màn chiếu. Khi MC hiện, thẻ Kết quả/Bình chọn dời chỗ để không đè MC.

**Mẫu và số đo (bắt buộc khớp ≤ 2 px):**
- Ảnh 5 cảnh: `assets-local/cinema-ffa/v2-seated50/layout/mc-a-5-canh.png`: đang chiếu, kết quả, bình chọn lớn, bình chọn gọn, màn chờ. Thêm `mc-a-video.png`.
- `assets-local/cinema-ffa/v2-seated50/layout/layout-mc-a.json` (canvas 1080×1920, video `[28,352,1024,576]`):
  - MC `box [896,725,148,203]`, nguồn `mc/kelly.png` crop `[0,0,273,375]`. Dùng ảnh MC Kelly theo theme hiện tại; nếu theme có slot MC thì lấy theo slot.
  - Khung lời: `text.default [52,840,832,78]`; khi đang có POLLC thì `[52,752,832,78]`; `fontSize 28`, tối đa 2 dòng.
  - Câu dài hơn 2 dòng thì **chia trang**: mỗi trang tối đa 2 dòng, tự lật trang. Thời gian mỗi trang tỉ lệ số ký tự, tối thiểu 2,5 s. Không thu nhỏ chữ dưới 28 px, không cắt "…".
  - `cardsWhenMc`: RESULT, POLL, POLLC đổi từ `from` sang `to` (kèm `scale`) khi `mc.visible`. Chuyển động mềm khoảng 250 ms, không giật.

**Dữ liệu:** dùng trường sẵn có `CinemaSnapshot.mc = { visible, text }` (`packages/contracts/src/index.ts:1271`). **Không sửa contract, không sửa server** (làn Codex 1). Hiện server luôn gửi `visible:false`. Để thử, dùng snapshot mock trong test, Storybook hoặc trang mock của overlay; nếu cần thêm tham số mock ở overlay thì chỉ thêm phía overlay. P3 lõi (Codex 1) sẽ đẩy giá trị thật sau.

**Ca biên phải có test:**
- `visible` false → true → false giữa chừng: MC, khung lời và thẻ di chuyển mượt, không nhảy layout.
- `text` null khi `visible` true: chỉ hiện MC, không hiện khung lời trống.
- Câu 1 dòng, 2 dòng, 5 dòng (chia 3 trang).
- Đổi cảnh: video → kết quả → bình chọn lớn → bình chọn gọn → màn chờ, khi MC đang hiện.
- Theme mặc định và theme winterlands.

**Test:**
- E2E bbox: MC, khung lời và thẻ ở 5 cảnh so `layout-mc-a.json` ≤ 2 px.
- Phép đo chữ đè viền và cắt chân chữ như C-0586 cho khung lời MC.
- Ảnh chụp 5 cảnh ghép thành 1 tấm cạnh `mc-a-5-canh.png` để coordinator so; tự phóng to soát trước khi report.
- typecheck, test overlay/cinema, `git diff --check`. Full E2E 1 lượt (`QUIZ_CINEMA_ENABLED=1`) khi CPU nền < 25 %; Codex 1 đang có test nặng P2, chạy sau Codex 1 hoặc khung đêm.

**Xong khi:**
- Nhánh `codex2/c-0599-cinema-mc-a` từ `origin/main`, push, 1 report.
- Ảnh đặt ở `E:/temp/c-0599/`, không commit ảnh.
- Coordinator soát rồi xin người dùng duyệt gộp.

**Quy tắc máy:** chỉ chạy nền/headless; không computer use, không mở cửa sổ trên máy người dùng, không chạy CHAY_GAME/open-game-windows, không tắt tiến trình không do mình bật.
