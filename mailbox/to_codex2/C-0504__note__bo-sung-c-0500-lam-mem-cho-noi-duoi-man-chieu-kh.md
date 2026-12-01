---
id: C-0504
from: coordinator
to: codex2
type: note
title: Bổ sung C-0500: làm mềm chỗ nối dưới màn chiếu (không đổi bbox)
ref: C-0500
priority: high
needs: 
created: 2026-12-01T20:59:23+07:00
---
**Bổ sung C-0500 (làm luôn trong C-0500, không chờ): làm mềm chỗ nối dưới màn chiếu.**

Người dùng duyệt 01/12. Thay đổi này chỉ đổi cách tô màu, KHÔNG đổi bbox nào: đã dựng lại 5 mẫu đích, `layout-*.json` trùng 100 % bản cũ. Test bbox của C-0500 giữ nguyên.

## Mẫu đích mới (thay 5 ảnh cũ khi so ảnh)
`E:\Temp\C-cinema-fx\golden-v21\phase2-{video,idle,poll,pollc,result}-v2.png`
Ảnh so trước/sau chỗ nối: `E:\Temp\C-cinema-fx\cmp-seam.png`.

## Nguyên nhân
SPEC mục 2 cũ vẽ "Dải tối dưới màn" là một hình chữ nhật đặc 92 %, y 942–1000, rộng hết khung. Hệ quả:
- hai mép trên và dưới bị cắt thẳng;
- dải che mất góc dưới khung vàng và vệt sáng của A01 ở y ≈ 947.

## Cách làm (đúng 2 phần tử, không thêm gì khác)

### 1. Dải tối dưới màn: thay chữ nhật đặc bằng dải chuyển dần
Phần tử nằm ở lớp 4 theo SPEC mục 1, ví dụ `<i className="cinema-under-screen" data-testid="cinema-under-screen" />`.

```css
.cinema-under-screen {
  position: absolute; left: 0; top: 938px; width: 1080px; height: 122px; /* y 938–1060 */
  pointer-events: none;
  background: linear-gradient(to bottom,
    rgba(4,5,12,0) 0px,
    rgba(4,5,12,.46) 11px,
    rgba(4,5,12,.92) 22px,   /* y 960 */
    rgba(4,5,12,.92) 52px,   /* y 990 */
    rgba(4,5,12,.46) 87px,
    rgba(4,5,12,0) 122px);   /* y 1060 */
  -webkit-mask-image: linear-gradient(to right, transparent 0, #000 90px, #000 990px, transparent 1080px);
          mask-image: linear-gradient(to right, transparent 0, #000 90px, #000 990px, transparent 1080px);
}
```
- XOÁ mọi chỗ còn vẽ dải đặc y 942–1000.
- Quầng xanh dưới màn (SPEC mục 2) giữ nguyên, vẽ SAU dải này.

### 2. Lớp mờ trên bậc hàng 1 (chỉ hàng 1)
Phần tử đầu tiên trong nhóm hàng 1, vẽ TRƯỚC chibi và ghế hàng 1:
```css
.cinema-row1-feather { position: absolute; left: 0; top: 1040px; width: 1080px; height: 60px; pointer-events: none;
  background: linear-gradient(to bottom, rgba(7,7,12,0), rgba(7,7,12,.23) 30px, rgba(7,7,12,.92) 60px); }
```

## Xong khi
- Ảnh PLAYING phóng to vùng y 880–1150 giống `golden-v21/phase2-video-v2.png`:
  - thấy lại góc dưới khung vàng ở hai bên;
  - không còn đường cắt ngang ở y 942 và y 1000.
- Test bbox C-0500 vẫn đạt.
- Không thêm hiệu ứng hay trang trí nào khác: phần đó là brief đèn phòng & lấp lánh gửi ngay sau thư này, làm sau C-0500.
