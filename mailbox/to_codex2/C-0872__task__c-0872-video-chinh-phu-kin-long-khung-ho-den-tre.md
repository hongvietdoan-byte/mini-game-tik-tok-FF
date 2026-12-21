---
id: C-0872
from: coordinator
to: codex2
type: task
title: C-0872 Video chính phủ kín lòng khung (hở đen trên/dưới) — cùng nhánh C-0871, gộp sau live
ref: C-0871
priority: high
needs: 
created: 2026-12-21T10:39:48+07:00
---
# C-0872 — Video chính phải phủ kín lòng khung (hở đen trên/dưới) — làm CÙNG nhánh C-0871

Bổ sung cho C-0871, cùng nhánh `codex2/c-0871-cinema-light-bg`, cùng ràng buộc (người dùng đang LIVE, không đụng main/8787, test trình duyệt chờ cổng C-0806, chromium không msedge). Gộp sau live.

## Hiện trạng (coordinator đã đo)

Người dùng chiếu file 3840×2160 (16:9) → hở dải đen phía trên và dưới video, hai bên gần như kín.

Nguyên nhân: khung chiếu `.cinema-screen-surface` 1024×576 @ (28,352) (`cinema.css:78-90`) đúng bằng vùng đen của ảnh rạp, nhưng mép TRONG của viền vàng rộng hơn và cao hơn hẳn (đo trên `master-hall-fit-2160.png` thu về 1080×1920):
- mép trong viền: trái x≈23, phải x≈1055, trên y≈338, dưới y≈943 → lòng khung ≈ 1032×605 @ (23,338), tỉ lệ ≈ 1.706 (không phải 16:9).
- giữa viền và video: trên 14 px, dưới 15 px gần đen (độ sáng 4–12); hai bên chỉ 4–5 px và có ánh vàng → người dùng thấy hở trên/dưới.
- Bốn góc viền vát chéo (chamfer).

## Yêu cầu

1. Tự đo lại chính xác mép trong viền vàng (4 cạnh + 4 góc vát) trên ảnh rạp, ghi số đo vào note + hằng số dùng chung (một chỗ duy nhất, ví dụ `CINEMA_SCREEN_MEDIA_BOX`).
2. Mọi lớp HÌNH chiếu trong khung phải phủ kín lòng khung đó, không hở đen, không đè lên viền vàng:
   - video file máy `.cinema-screen-video` → `object-fit: cover` trong hộp lòng khung (cắt nhẹ hai bên ~2 %, không méo hình).
   - YouTube / Drive iframe + `.cinema-screen-retained-player`: iframe không có cover → đặt iframe 16:9 theo chiều cao lòng khung (≈1075×605), canh giữa, container `overflow:hidden` cắt theo lòng khung.
   - video nền của C-0871 và nền đen màn chờ `.cinema-idle-screen`: cùng hộp lòng khung.
   - Góc: `clip-path` polygon theo góc vát để video không lòi ra ngoài viền ở 4 góc.
3. KHÔNG đổi vị trí/kích thước chữ màn chờ, poll, result, ended, MC, ghế. Chỉ các lớp hình/video nền trong khung.
4. Trạng thái `is-global` (POLLC, C-0870) phải dùng cùng hộp mới, không lệch.
5. Cập nhật các test bbox đang khoá 1024×576 @ (28,352) cho video/iframe sang hộp mới; giữ test cho chữ/poll như cũ.

## Test + bằng chứng

- Bbox: video file, YouTube, Drive, video nền, nền đen màn chờ đều = hộp lòng khung ±1 px; với file 16:9 không có pixel đen trong lòng khung (lấy mẫu 4 dải sát mép trên/dưới/trái/phải, độ sáng trung bình phải là của video, dùng fixture video sáng màu trong git).
- 4 góc: pixel ngay ngoài góc vát vẫn là viền vàng của ảnh rạp (video không lòi ra).
- Ảnh 1080×1920 + crop phóng to ×3 vùng cạnh trên, cạnh dưới và 1 góc, cho: video file 16:9, YouTube, video 4:3 (phải cover, cắt trên/dưới, không méo). Lưu `E:/temp/c-0871/`, không commit ảnh.
- Gộp chung report với C-0871: SHA, file, typecheck, unit nối tiếp, spec Cinema liên quan 3 lần đạt, full E2E 1 lượt `QUIZ_CINEMA_ENABLED=1` (sau live).
