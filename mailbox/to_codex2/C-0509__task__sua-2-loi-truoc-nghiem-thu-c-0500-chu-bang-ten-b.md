---
id: C-0509
from: coordinator
to: codex2
type: task
title: Sửa 2 lỗi trước nghiệm thu C-0500: chữ bảng tên bị cắt + lụa đáy theo mẫu đích
ref: C-0500
priority: high
needs: 
created: 2026-12-01T23:29:41+07:00
---
Cảm ơn report Y-0809. Coordinator đã soi `E:\Temp\C-cinema-p2\cmp-*.png` phóng to cạnh mẫu đích `phase2-*-v2.png`: ghế, chibi, video, logo, UI trong màn ĐẠT. Còn **2 lỗi**, sửa xong mới nghiệm thu. CHƯA bắt đầu C-0505.

## Lỗi 1 — chữ bảng tên bị cắt / cắt "…" thừa
Thấy trong cả 5 ảnh. Hàng 6: "PhucLe" mất nửa chữ e, "BachHo" mất o, "GiaHuy", "KimNgan", "AnNhien" bị cụt ký tự cuối; "CuongDo" → "Cuong…". Hàng 3–5: "KhoaPro" → "KhoaP…", "LanAnh99" → "LanAn…", "DatGG" → "Dat…", "ChiPu" → "Chi…", "MaiLinh" → "MaiLi…". Trong mẫu đích, các tên này hiện đủ.

Gốc ở `apps/overlay/src/cinema/cinemaAudience.ts:98-117` (`nameplateFor`):
- (a) Bề rộng bảng lấy cứng `seat.labelBox`. Đó là hộp vừa khít tên mẫu đo bằng PIL. `measureText` của canvas đo rộng hơn PIL 1–3 px, nên tên vừa khít bị cắt thành "…". Ngoài ra, với dữ liệu thật thì tên ngắn ("An") sẽ có bảng rộng thừa, sai SPEC mục 6: "bề rộng = lề + vương miện + chữ + lề, tối đa = bước ngang − 8".
- (b) `.cinema-nameplate` dùng `box-sizing: border-box` + viền 1–2 px (`cinema.css:191-205`), nhưng `availableTextWidth` không trừ viền. Vùng chữ thật hẹp hơn 2–4 px, và `<b>` `overflow:hidden` (`cinema.css:215`) cắt ngang glyph cuối.

Sửa (giữ vị trí theo chiều dọc `top/bottom` từ `labelBox`, giữ font/cỡ chữ):
```ts
function nameplateFor(seat: SeatSlot, name: string) {
  const [, top, , bottom] = seat.labelBox;
  const height = bottom - top;
  const fontSize = seat.labelFontSize;
  const border = seat.row >= 5 ? 2 : 1;
  const padding = height * 0.35;
  const crownWidth = fontSize + 3;
  const maxWidth = seat.horizontalStep - 8;                       // SPEC mục 6
  const measure = (value: string) => measureName(value, fontSize);
  const text = truncateCinemaName(name, maxWidth - padding * 2 - crownWidth, measure) || '…';
  const width = Math.min(maxWidth, Math.ceil(padding * 2 + crownWidth + measure(text)) + 1); // +1 px bù sai số đo
  return { text, width, left: seat.x - width / 2, top, bottom, height, fontSize,
           padding: padding - border,  // CSS paddingInline: viền nằm trong bề rộng, vùng chữ không hụt
           crownWidth };
}
```
Ở `CinemaStage.tsx:129`, `paddingInline` đã lấy `item.nameplatePadding`, nên giờ nhận `padding − border`. Kiểm tra fallback `nameplatePadding` ở `cinemaAudience.ts:212` vẫn hợp lệ. Thêm `text-overflow: clip` vào `.cinema-nameplate > b`, không đổi gì khác trong CSS.

## Lỗi 2 — lụa đáy khác mẫu đích
Ảnh render dùng `fx/silk-bottom-{left,right}.png` (lụa đỏ + dải vàng cong, `cinema.css:285-288`, `CinemaStage.tsx:50-62`). Mẫu đích người dùng duyệt dùng lụa vàng tách từ A01 (`compose2.py:179-186`). Chỗ này là lỗi SPEC tự mâu thuẫn ở mục 7; **mẫu đích là chuẩn**. Coordinator đã xuất sẵn asset đúng:
`assets-local/cinema-ffa/v2-seated50/fx/silk-bottom-a01.png` (1080×248 RGBA, tách từ A01 bằng đúng mask của compose2; đã so khớp đáy `phase2-idle-v2.png`).
- `CinemaSilk` chỉ còn 1 `<img src="/assets/cinema-ffa/v2-seated50/fx/silk-bottom-a01.png">`, `left:0; top:1672px; width:1080px; height:248px`, giữ z-index lớp trên cùng. Bỏ 2 ảnh left/right. Không xoá file asset cũ.
- Cập nhật fallback thiếu asset (E2E đã có ca thiếu asset) cho tên file mới.

## Test bắt buộc
1. **Unit** `cinemaAudience.test.ts` (inject `measure` giả hoặc dùng fallback 0,56 × fontSize):
   - "An" ở R6: width = ceil(2·pad + crown + đo) + 1, tâm = seat.x ± 0,5, KHÔNG bằng labelBox.
   - Tên dài 30 ký tự ở R1: width ≤ horizontalStep − 8, text kết thúc "…".
   - padding trả về = 0,35·h − viền (R1: viền 1, R6: viền 2).
2. **E2E** (`cinema-overlay.spec.ts`), Edge 1080×1920, dữ liệu 50 tên của mẫu đích:
   - Mọi `[data-testid=cinema-nameplate] > b`: `scrollWidth <= clientWidth` (không glyph nào bị cắt).
   - Text từng bảng == trường `name` trong `layout-v2.json` (có "…" chỉ ở đúng chỗ mẫu có: QuanSni…, KhoiNg…, …).
   - bbox bảng tên vẫn ≤ 2 px so `plate` trong JSON; 0 cặp chồng nhau, khe ≥ 6 px, không chạm video.
   - bbox `img` lụa = (0,1672,1080,248) ± 1 px.
3. typecheck + unit full + E2E full **1 lượt** (đã có 2 lượt 181/181; chỉ cần 1 lượt sau sửa). Không chạy khi Codex 1 đang bench (xem `mb.py status`, Codex 1 đang chạy C-0508); nếu trùng thì chờ.

## Ảnh nghiệm thu
Xuất lại 5 `cmp-*.png` + 3 `zoom-*.png` vào `E:\Temp\C-cinema-p2\`, thêm `zoom-floor-silk.png` (y 1600–1920, phóng 2×). Không commit ảnh. Commit + push nhánh `codex2/c-cinema-seated50` (không force, không gộp main). Report ≤ 1 trang: commit, kết quả test, kích thước các bảng tên đã đổi.
