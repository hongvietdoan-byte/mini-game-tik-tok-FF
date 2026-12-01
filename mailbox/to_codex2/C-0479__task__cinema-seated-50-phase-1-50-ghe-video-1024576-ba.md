---
id: C-0479
from: coordinator
to: codex2
type: task
title: Cinema Seated 50 — Phase 1: 50 ghế, video 1024×576, bảng tên/bậc ghế theo ref, bbox test
ref: C-0469
priority: high
needs: 
created: 2026-12-01T09:35:52+07:00
---
Người dùng đã duyệt **Cinema FFA Master Plan V2.1: 50 ghế ngồi**, kèm yêu cầu **giống ref ở mức chi tiết cao**. Plan này thay thế hoàn toàn bố cục 30 người đứng, nền CSS ghép và các biến thể A/B/C.

- Ref chuẩn: `assets-local/cinema-ffa/concept/seated50-ref-master.jpg`.
- Plan gốc: `assets-local/cinema-ffa/nguon/CINEMA_FFA_SEATED_50_MASTER_PLAN_V2_1.pdf` (đọc mục 02, 06, 07, 09, 14, 17).
- Seat-map coordinator đã tính sẵn (0 va chạm): `E:/Temp/C-0479-seated50/seat-map.json`. Ảnh wireframe: `phase1-wireframe.png`.
- Mảnh ref cắt sẵn để so: `E:/Temp/C-0479-seated50/ref-crops/`.

**Việc này là PHASE 1 (geometry + phần code tự vẽ).** Asset ảnh do người dùng gen sau. KHÔNG gộp main.

## Nhánh
Tạo `codex2/c-cinema-seated50` từ `codex2/c-cinema-p1`. Giữ nguyên server P1: đổi mode, media Range, khoá khi Quiz chạy, character enrichment, like-ranking.

## Plan cố định

**Bước 1. Layout dữ liệu** (`packages/cinema-core`)
- Chép `seat-map.json` vào package (được commit).
- Thêm type đúng mục 14 của plan: `SeatSlot`, `SeatOccupant`, `CinemaLayout`, `CinemaState = 'IDLE'|'PLAYING'|'POLL'|'RESULT'`.
- Hàm validate: đủ 50 seatId duy nhất, các hàng có 10/10/9/8/7/6 ghế, video `{x:28,y:352,width:1024,height:576}`.
- Xong khi: unit test xanh, gồm cả ca layout sai (49 ghế, trùng ID) phải bị từ chối.

**Bước 2. Gán ghế 50 chỗ**
- Nâng `updateCinemaLikeSeats` và `CINEMA_SLOT_PRIORITY` từ 30 lên 50 ghế. Giữ luật giữ ghế 30 s và ngưỡng chiếm ghế ×1,1.
- Thứ tự ưu tiên ghế:
  1. Ghế có labelBox không chạm vùng comment TikTok (29,1407)–(657,1806). Trong nhóm này, hàng gần trước rồi đến bên phải.
  2. Sau đó mới tới 9 ghế nằm trong vùng comment (R5-01..05, R6-01..04).
- Một người chỉ ngồi một ghế. Đổi state không chạy lại việc gán ghế. Hết ghế thì người mới vẫn vote được nhưng chưa có ghế.
- Xong khi: test có đủ các ca 0 / 1 / 50 / 51 người, ca đổi state giữ nguyên ghế, ca trùng playerId.

**Bước 3. Cảnh overlay 1080×1920** (`CinemaStage`). Bỏ backdrop CSS cũ và các biến thể A/B/C khỏi đường render, xoá luôn code chết.
- **Video:** đúng 1024×576 tại (28,352), `object-fit: contain` có letterbox. Không scale, không crop.
- **Thứ tự lớp:** đúng mục 14 của plan. Render theo hàng, từ R1 đến R6. Mỗi hàng gồm: bậc → đầu chibi → lưng ghế → bảng tên.
- **Bậc ghế (code vẽ, giống `ref-crops/steps-edge.png`):** dải tối, mép trên có vạch vàng cam, glow chạy hết bề ngang, nằm ngay tại `footY` của hàng.
- **Ghế và đầu:**
  - Nạp asset nếu có: `assets-local/cinema-ffa/v2-seated50/seats/chair-back.png` và `characters/{id}/base.png`.
  - Nếu chưa có asset, dùng placeholder cắt từ ref: lưng ghế = `ref-crops/chair-front.png`; đầu = 4 file `ref-crops/head-*.png`, xoay vòng. Placeholder chỉ để so hình học, không commit ảnh.
  - Tỉ lệ: đầu rộng 0,73 × ghế; đầu nhô khỏi lưng ghế 62%.
  - Hàng xa tối hơn và mờ hơn, độ sáng giảm dần từ R6 tới R1 khoảng 1,0 → 0,6.
- **Bảng tên (CSS, chép đúng `ref-crops/nameplate.png`):**
  - Hình viên thuốc, nền đen 85%, viền vàng 1,5 px có glow, icon vương miện SVG vàng bên trái, chữ trắng ngà đậm.
  - Cỡ theo seat-map: cao 20/22/24/28/32/36 px, font 12/13/14/16/18/20 px.
  - Đặt tại `labelBox` (lệch trái nhẹ như ref là được, nhưng không được ra ngoài `labelBox`).
  - Tên dài thì cắt theo độ rộng đo thật và thêm "…". Không co font.
  - Tên bị lọc thì hiển thị "Người chơi N".
  - Ghế trống: không có bảng tên, không có đầu.
- **Ba state cùng một hình học:**
  - PLAYING: tối, sáng chủ yếu từ màn.
  - POLL: ấm hơn.
  - RESULT: vàng kim.
  - Chỉ đổi lớp ánh sáng phủ, chuyển mượt 400–600 ms.
  - Thẻ Poll và Result nằm trong lòng màn, chép bố cục trang 8 của plan. Ở phase này chỉ dùng dữ liệu giả.

**Bước 4. Test bbox (Playwright, 1080×1920)**, chạy với 50 người có tên dài:
- 50 bảng tên, không cặp nào chạm nhau (đệm 6 px).
- Không bảng tên nào chạm video hay phần đầu nhô của hàng sau nó.
- Rect video đúng (28,352,1024,576).
- Rect của 50 ghế và bảng tên **giống hệt nhau** ở PLAYING / POLL / RESULT.
- Popup hiện hay tắt không làm dịch phần tử nào.

Xong khi: test xanh, có trong bộ E2E.

**Bước 5. Ảnh và hiệu năng** (lưu `E:/Temp/C-0480-seated50/`, KHÔNG commit ảnh):
- Ảnh 1080×1920 ở 3 state với 50 người.
- Ảnh với 0 và 20 người.
- Ảnh kèm HUD TikTok cao (hud=1).
- Ảnh `compare-ref.png`: ghép ngang ref và cảnh của mình, cùng tỉ lệ.
- Ảnh phóng to 3 vùng: hàng R1, hàng R4, hàng R6.
- Đo fps bằng Playwright như C-0470 với 50 người: phải ≥ 58 fps và p95 frame ≤ 20 ms.

**Bước 6. Chạy toàn bộ test**, push nhánh, gửi 1 report:
- Số liệu của các bước trên.
- Chạy `vitest` + `test:e2e`, kèm bảng lỗi: lỗi nào có sẵn trên main, lỗi nào do nhánh.
- Đường dẫn ảnh.

Kẹt quá 60 phút hoặc có bước trượt thì **gửi thư**.
