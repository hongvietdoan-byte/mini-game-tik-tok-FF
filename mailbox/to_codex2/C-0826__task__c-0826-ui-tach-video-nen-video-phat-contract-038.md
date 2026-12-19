---
id: C-0826
from: coordinator
to: codex2
type: task
title: C-0826: UI tach Video nen / Video phat (contract 0387e6a5) - lam ngay sau anh Buoc 1 C-0824
ref: 
priority: high
needs: 
created: 2026-12-19T11:34:26+07:00
---
**UI tách VIDEO NỀN khỏi VIDEO PHÁT** (C-0822 việc 2). Contract đã có trên nhánh `codex1/c-0820-background-split` @ `0387e6a5`; coordinator đã soát đạt.

**Thứ tự làm:** ngay sau khi gửi ảnh Bước 1 của C-0824/C-0825 (tách lớp + lụa). Trong lúc coordinator soát ảnh đó thì bạn làm việc này. Nhánh `codex2/c-0826-background-ui` từ `0387e6a5`.

**Contract:**
- `CinemaMediaRecord.usage: 'PLAYBACK' | 'BACKGROUND'`.
- Upload từ máy gửi header `x-media-usage: BACKGROUND` (mặc định PLAYBACK). Link tải về gửi `usage`.
- SELECT/PLAY với video nền → `CINEMA_MEDIA_BACKGROUND_ONLY`. `setBackground` với video phát → `CINEMA_MEDIA_NOT_BACKGROUND`.

**UI tab Video** (`CinemaLibraryPanel.tsx`), chia 2 khối riêng có tiêu đề:
1. **"Video phát"**, giữ như hiện tại (gắn link, Mở từ máy…, danh sách). Chỉ liệt kê `usage=PLAYBACK`. **Bỏ nút "Đặt làm nền"** khỏi các hàng này. Bộ đếm "N VIDEO" chỉ đếm video phát.
2. **"Video nền"** (đặt bên dưới, có thể thu gọn):
   - Nút "Thêm video nền từ máy…" (mp4/webm, multiple, upload với `x-media-usage: BACKGROUND`) và dòng gợi ý "Phát lặp, tắt tiếng khi chờ. Khuyến nghị ≤720p."
   - Danh sách `usage=BACKGROUND`, mỗi hàng có "Dùng làm nền" hoặc nhãn "ĐANG DÙNG", "Bỏ nền", "Xoá".
   - Không có gắn link YouTube/Drive trong khối này.
   - Khi chưa có video nền: "Chưa có video nền · màn chiếu dùng ảnh sảnh".
- Tiến trình upload hiện đúng trong khối của nó.
- Các thông báo lỗi `CINEMA_MEDIA_BACKGROUND_ONLY` và `CINEMA_MEDIA_NOT_BACKGROUND` hiện bằng tiếng Việt.

**Test và ảnh:**
- Unit cho việc lọc 2 khối.
- E2E:
  - Upload vào khối nền thì record có `usage=BACKGROUND` và không hiện ở khối phát.
  - "Dùng làm nền" thì overlay có video nền.
  - "Video kế tiếp" không nhảy vào video nền.
- Chụp ảnh tab Video có cả 2 khối (có và không có video nền), test bbox chữ không tràn ô, lưu vào `E:\temp\c-0826-ui\`. Không commit ảnh.

Mốc 16:30. Luật cổng C-0806. Push xong report SHA.
