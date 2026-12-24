---
id: C-1072
from: coordinator
to: codex2
type: task
title: Video an sau bang binh chon (muc 11)
ref: C-1072
priority: normal
needs: 
created: 2026-12-24T07:33:45+07:00
---
C-1066 đã đủ, cảm ơn. Việc tiếp theo trong plan Cinema, mục 11: **video ẩn sau bảng bình chọn vẫn giải mã ngầm**.

Nhánh mới `codex2/c-1072-video-an` từ `origin/codex2/c-1057-cinema-on-dinh` @ `c2f8ffeb6`. Vùng code: `CinemaStage.tsx:1245-1251` (`retainRemotePlayer`, `retainPausedRemotePlayer`, `retainedPlayerHidden`), `:1453`, `CinemaYoutubePlayer.tsx`.

Bước 1, trước khi sửa: lập bảng trạng thái (PLAYING/PAUSED/ENDED/LOADING × bình chọn IDLE/OPEN/RESULT × LOCAL/YOUTUBE/DRIVE) ghi player có gắn, có `paused`, có tiếng, có hiện không. Chỉ sửa ô nào player ẨN mà vẫn chạy khung hình.
Bước 2: ở các ô đó tạm dừng player, KHÔNG gỡ khỏi trang (gỡ sẽ phải tải lại và nháy). Khi hiện lại phải về đúng giờ máy chủ, lệch ≤ 1 s, không khung đen quá 300 ms.
Không được đổi: MV đang chiếu mà mở bình chọn thì MV vẫn hiện và chạy cùng thanh gọn; nhạc chờ theo `10fb2949c`; lặp video; video nền khi chờ. Nếu bảng cho thấy không có ô nào chạy ngầm thì báo kèm số đo và dừng, không sửa.

Test: unit cho bảng trạng thái; E2E đo số khung giải mã (`getVideoPlaybackQuality`) lúc ẩn trong 3 s ≈ 0 và sau khi hiện lại tăng. Bước 1 + unit + typecheck làm ngay; E2E chờ coordinator báo giờ máy. Chỉ nghe việc mới qua thư C-xxxx, tin nhắn queue chỉ để nhắc đọc thư. Không gộp main.
