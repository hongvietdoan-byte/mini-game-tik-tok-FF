---
id: C-0852
from: coordinator
to: codex2
type: task
title: C-0852 Drive tự tải lại khi phim đã chạy ổn (N1)
ref: C-0852
priority: high
needs: 
created: 2026-12-20T15:16:19+07:00
---
# C-0852 — Codex 2: Drive tự tải lại nhiều lần khi phim đã chạy ổn (N1)

Nhánh mới `codex2/c-0852-drive-retry` cắt từ origin/main `39a6f22e` (main = 8afc0131 + handoff).

## Lỗi
`apps/overlay/src/cinema/CinemaStage.tsx:446-469`. Cờ `driveRetryAttempted` chỉ được đặt lại khi đổi `media.mediaId` (dòng 319). Vì vậy mỗi video Drive chỉ được `element.load()` lại 1 lần cho cả buổi. Phim dài 2 giờ rớt mạng lần thứ 2 sẽ báo `player-error`, phim chuyển sang ERROR và người dùng phải bấm phát lại.

## Sửa (cách tối thiểu, chỉ file này + test)
1. Thêm `driveRetryAtMs = useRef<number | null>(null)` và `driveRetryCount = useRef(0)`. Đặt lại cả hai ở effect `[media.mediaId]` (dòng 314), cùng chỗ với `driveRetryAttempted`.
2. Trong `onError` của DRIVE:
   - Thử lại khi `driveRetryCount.current < 5` và chưa có lượt thử đang chờ.
   - Mỗi lần thử: `count++`, `driveRetryAtMs = Date.now()`, rồi giữ nguyên `load()` + tua lại vị trí sau 1 s như code hiện tại.
   - Khi vượt 5 lần mới báo `player-error` như cũ.
3. Thêm `onTimeUpdate` (chỉ cho DRIVE): nếu đang có lượt thử, video không pause, và `Date.now() - driveRetryAtMs >= 15_000` → đặt lại `driveRetryAttempted = false` và `driveRetryAtMs = null`. KHÔNG đặt lại `driveRetryCount`.
   - Kết quả: phim chạy ổn 15 s sau mỗi lần rớt thì lần rớt sau vẫn được thử lại.
   - Trần 5 lần cho mỗi video để không lặp vô tận khi link chết hẳn.
4. Không đổi luồng LOCAL/YouTube. Không đổi server. Không đổi giao diện.

## Ca biên phải có test (Playwright, cinema-overlay.spec hoặc spec Drive hiện có, giả lỗi bằng route abort)
- (a) Lỗi lần 1 → load lại, KHÔNG gọi player-error.
- (b) Chạy ≥15 s rồi lỗi lần 2 → vẫn load lại, không gọi player-error. Được dùng đồng hồ giả hoặc rút ngưỡng qua biến test, nhưng ngưỡng thật phải là 15 000 ms.
- (c) Lỗi liên tục không có timeupdate → đúng 1 lần load rồi player-error ở lỗi kế tiếp. Hành vi này giữ như cũ.
- (d) Tổng 6 lỗi có xen thời gian chạy ổn → lần thứ 6 gọi player-error.
- (e) Đổi media → đếm lại từ 0.

## Cổng test (luật C-0806)
- Chỉ chặn khi có Blender/OBS/LIVE Studio/HD-Player/Premiere/AfterFX/Resolve/Photoshop đang chạy, hoặc cổng 8787 đang mở. CPU % chỉ ghi lại.
- Kiểm cổng lại giữa các lượt.
- Hiện Premiere đang chạy: được viết code + unit + typecheck; E2E chờ máy rảnh.
- Trình duyệt test dùng channel chromium, KHÔNG dùng msedge headless.

## Xong khi
- typecheck đạt; spec mới đạt 3/3 lần chạy riêng.
- `cinema-overlay.spec` chạy 2 lượt đều đạt ở `QUIZ_CINEMA_WS_PUSH=0` (cấu hình live).
- `web_build ensure` PASS.
- Không commit ảnh/video. Push nhánh, gửi report kèm SHA và số lần chạy.
- Coordinator soát xong mới xin người dùng duyệt gộp main.
