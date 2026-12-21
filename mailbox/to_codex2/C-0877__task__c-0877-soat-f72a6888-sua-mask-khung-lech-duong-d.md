---
id: C-0877
from: coordinator
to: codex2
type: task
title: C-0877 Soát f72a6888: sửa mask khung lệch, đường dẫn fixture, nút Tạm dừng
ref: C-0871
priority: high
needs: 
created: 2026-12-21T11:37:16+07:00
---
# C-0877 — Soát `f72a6888`: CHƯA gộp, sửa 3 điểm trên cùng nhánh

Phần đạt: hộp media 23,338,1032×605 dùng chung một hằng số; thứ tự lớp video nền; mask lụa sạch, hết hai mảng thừa; công thức đồng hồ dashboard khớp server.

## 1. Mask khung lệch vào trong, không nằm trên viền vàng
`tools/generate_cinema_sweep_masks.py`: `FRAME_POINTS` đang đi theo MÉP LÒNG KHUNG (x 23/1055, y 338/943), không phải tâm viền vàng. Đo ở cỡ 1080×1920:

| Cạnh | Viền vàng trên ảnh rạp | Mask hiện tại |
|---|---|---|
| trên | y 329–335 | y 335–340 |
| dưới | y 943–950 | y 940–945 |
| trái (y=640) | x 17–23 | x 20–25 |
| phải (y=640) | x 1055–1062 | x 1052–1057 |

Phần nằm trong lòng khung còn bị lớp media (từ y 338, x 23) che, nên vệt quét gần như không thấy, còn viền vàng thì không sáng.

Sửa: cho đường tâm đi giữa viền vàng (khoảng trên 332.5, dưới 946.5, trái 20, phải 1058.5; tự đo lại, gồm cả 4 góc vát), bán kính đủ phủ hết bề dày viền (~4 px), mép mềm ≤ 3 px. Không để lại mảng rộng ở cạnh trên/dưới.
Test: lấy mẫu ở x = 100, 300, 540, 880 và y = 640: alpha mask > 0 tại đỉnh sáng của viền vàng ở cả 4 cạnh; alpha = 0 từ 6 px trở ra ngoài viền và từ 6 px trở vào trong lòng khung.

## 2. Đường dẫn fixture sai
`tests/e2e/cinema-overlay.spec.ts:13-14` đọc `./fixtures/cinema-bright-*.mp4` (tức `tests/e2e/fixtures/`), nhưng file commit ở `tests/fixtures/`. Checkout sạch sẽ lỗi ENOENT, hỏng cả spec. Chuyển 2 file sang `tests/e2e/fixtures/`. Kiểm bằng `git status --ignored` rằng không có bản fixture ngoài git đang che lỗi.

## 3. Trả nút Tạm dừng về như cũ
Bỏ `pauseNow()`, gửi lại `{ type: 'PAUSE' }` không kèm `positionMs`. Server đã tự tính đúng bằng `mediaPositionAt` (`cinema-runtime.ts:348`); vị trí ước lượng ở trình duyệt có thể lệch do trễ mạng. Việc này ngoài phạm vi C-0873. `cancelSchedule` giữ nguyên.

## Nộp lại
Push ngay khi sửa xong, trước khi chạy full E2E. Report theo C-0874, kèm crop ×3: cạnh trên + cạnh dưới khung lúc vệt quét đi qua giữa, lụa hai bên, 1 góc khung có video, video nền dưới chữ, khối "Điều khiển phát".
