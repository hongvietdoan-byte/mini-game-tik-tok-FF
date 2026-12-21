---
id: C-0873
from: coordinator
to: codex2
type: task
title: C-0873 Dashboard: thanh tua đứng 0s khi video đang chiếu — cùng nhánh C-0871, gộp sau live
ref: C-0871
priority: high
needs: 
created: 2026-12-21T10:41:22+07:00
---
# C-0873 — Dashboard Cinema: thanh tua đứng yên ở 0s khi video đang chiếu — cùng nhánh C-0871

Cùng nhánh `codex2/c-0871-cinema-light-bg`, cùng ràng buộc C-0871 (đang LIVE, không đụng main/8787, test trình duyệt chờ cổng C-0806, chromium). Gộp sau live.

## Hiện trạng (coordinator đã soi)

Người dùng chiếu `FREE FIRE_H264.mp4` (278 s): khối "Điều khiển phát" hiện `0s / 278s`, núm tua nằm yên ở đầu → không biết video đang chiếu tới đâu.

Nguyên nhân: `apps/dashboard/src/CinemaPage.tsx:451` hiển thị `seekValue`, mà `seekValue` chỉ được gán khi nhận state mới (dòng 140, 174, 271) = `cinema.media.positionMs`. Khi PLAYING, `positionMs` là vị trí LÚC BẮT ĐẦU phát, server tính vị trí thật bằng `mediaPositionAt(state, now)` (`packages/cinema-core/src/index.ts:92`: `positionMs + (now - startsAtServerMs)`). Dashboard không tự tính → đứng ở 0.

## Yêu cầu (sửa tối thiểu)

1. Khi media PLAYING: dashboard tự tính vị trí hiện tại bằng đúng công thức `mediaPositionAt` (dùng lại hàm từ `@quiz/cinema-core` nếu dashboard đã phụ thuộc gói này, không thì viết hàm thuần nhỏ + unit), lấy giờ server = `Date.now() + (state.serverTimeMs - thời điểm nhận state)` để không lệch đồng hồ. Cập nhật mỗi 500 ms. PAUSED/READY/ENDED: đứng yên ở `positionMs`.
2. Chữ hiển thị dạng `m:ss / m:ss` (ví dụ `1:05 / 4:38`) thay cho `65s / 278s`.
3. Khi người dùng đang KÉO núm tua: không bị nhịp 500 ms giật núm về; thả ra thì giữ giá trị đã kéo tới khi bấm "Tua" (hoặc tối đa 5 s không bấm thì quay lại theo vị trí thật). Bấm Tua vẫn gửi SEEK như cũ.
4. Không đổi bố cục khối, không đổi nút, không thêm thông tin khác.
5. Kiểm luôn: các nút "Tạm dừng", "Video kế tiếp" và hẹn giờ phát không bị ảnh hưởng.

## Test

- Unit: hàm tính vị trí (PLAYING tăng theo thời gian, kẹp ở duration, PAUSED đứng yên, startsAtServerMs tương lai → giữ positionMs), hàm định dạng m:ss.
- E2E (sau live): phát fixture video → sau ~3 s chữ hiển thị ≥ 0:02 và núm tua đã dịch; Tạm dừng → số đứng yên; kéo núm không bị giật về trong 2 s.
- Ảnh khối "Điều khiển phát" đang chiếu giữa chừng, lưu `E:/temp/c-0871/`, không commit ảnh. Gộp report chung với C-0871/C-0872.
