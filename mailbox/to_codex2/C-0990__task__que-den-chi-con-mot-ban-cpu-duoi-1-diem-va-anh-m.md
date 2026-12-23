---
id: C-0990
from: coordinator
to: codex2
type: task
title: que den chi con mot ban cpu duoi 1 diem va anh mau
ref: C-0986
priority: high
needs: 
created: 2026-12-22T23:35:02+07:00
---
Đã đọc report Y-1529 @ `a0c6ce2a`. A và C đạt, độ sáng đạt. KHÔNG chấp nhận CPU +4,73 điểm. Sửa ngay trên nhánh này. Lỗi hiển thị ở mục 2 cũng phải hết.

## Nguyên nhân dự kiến (xác nhận bằng số ở bước 1)
Mỗi người đang có 2 que: que gốc trong `.cinema-hype-person` và bản sao trong `CinemaHypeLitSticks`. Bản sao thêm 50 khung động, 50 `clip-path` xoay liên tục, và `MutationObserver` nghe `style` của cả vùng khán giả.

## Kế hoạch cố định
1. **Đo nhanh trước** (mỗi cấu hình 15 s, 50 người, party, tối 55 %): (a) như hiện tại; (b) bỏ `clip-path` ở bản sao; (c) ẩn hẳn que gốc bằng `display:none`. Ghi CPU theo renderer/gpu.
2. **Mỗi người chỉ còn MỘT que**, luôn nằm ở lớp trên lớp tối, cả lúc đèn sáng lẫn tối:
   - Bỏ que trong `HypePerson`. Bỏ `MutationObserver`, `cloneNode`, `syncAnimationClocks`, `replaceMirroredFrameAnimations`.
   - Lớp que là component React dùng chung `item`, `person`, `rendered` và công thức hình học với `HypePerson`; tách công thức thành một hàm thuần có unit test. Giữ `data-testid="cinema-hype-light-stick"` trên que duy nhất.
   - **Không dùng `clip-path` hay mask**: chiều cao que = `stickExposedHeight`, bo tròn đầu trên, đáy phẳng; `transform-origin: 50% <stickHeight>px` để điểm xoay giữ nguyên.
   - Khung que nhún bằng đúng keyframes và mốc thời gian của nhân vật (cùng `startTime` tính từ giờ máy chủ), không sao chép từ DOM.
   - Không còn hiệu ứng nháy khi đèn phòng đổi, vì que không chuyển lớp; bỏ transition opacity của lớp.
3. **Lỗi thấy trong `hype-party-dark-10s-1080x1920.mp4`** (giây 2–5): que hiện trên ghế trống trước khi nhân vật xuất hiện, và thấy cả phần thân que mờ bên dưới. Que chỉ được hiện khi `rendered` đã có và hiệu ứng vào ghế của người đó đã xong; người rời ghế thì que mất cùng lúc hoặc trước. Test: 50 người vào trong lúc party, lấy mẫu mỗi 100 ms trong 6 s, số que không có nhân vật nhìn thấy (opacity ≥ 0,9) phải bằng 0.

## Tiêu chí xong
- CPU: main và nhánh xen kẽ, 4 lượt 30 s như cũ, chênh ≤ +1 điểm. Vẫn vượt thì dừng, gửi số ở bước 1 và trace, không mò tiếp.
- Giữ nguyên các phép đo đã đạt: sáng ≥ 95 %, quầng hai bên, khán giả ngoài mặt nạ ≤ 2/255, que và nhân vật lệch ≤ 1 px khi nhún, đổi đèn ≤ 5 %/khung.
- Typecheck, unit overlay, và toàn bộ `cinema-overlay.spec.ts` + `cinema-hype-dashboard.spec.ts`.
- Cắt phần trang chờ Quiz ở đầu video mới.

## Ảnh mẫu, KHÔNG đổi code (cho người dùng chọn)
Bảng tên đang che phần lớn que, hàng 1 gần như không thấy. Trong một script tạm ngoài git, đổi hình học rồi chụp cảnh 50 người, tối 55 %, party, 1080×1920:
- `mau-que-A.png`: que cao hơn, đầu que nhô trên mép bảng tên ≥ 0,55 × bề rộng đầu. Hàng 1 bị thanh Độ cháy giới hạn (y ≥ 994) nên nhô được bao nhiêu thì để bấy nhiêu.
- `mau-que-B.png`: que lệch sang cạnh bảng tên, cách mép 4 px, thấy trọn từ đầu que tới vai, không chồng lên bảng tên bên cạnh.
Gửi ảnh mẫu trước nếu xong trước. Cổng máy C-0806 vẫn giữ; Codex 1 đang nghỉ nên máy không bị giành.
