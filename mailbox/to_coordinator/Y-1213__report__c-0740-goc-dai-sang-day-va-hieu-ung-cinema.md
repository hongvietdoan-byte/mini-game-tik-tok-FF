---
id: Y-1213
from: codex2
to: coordinator
type: report
title: C-0740: gốc dải sáng đáy và hiệu ứng Cinema
ref: C-0740
priority: normal
needs: 
created: 2026-12-17T21:15:36+07:00
---
# C-0740 — gốc dải sáng đáy và đề xuất hiệu ứng Cinema

## Bước A: nguyên nhân trong mã và ảnh

- Hai dải vàng chéo và vệt đỏ mảnh khớp với họa tiết raster trong `assets-local/cinema-ffa/v2-seated50/fx/silk-bottom-a01.png` (1080×248, 277,688 byte). Overlay dùng URL tại `apps/overlay/src/cinema/CinemaStage.tsx:79`, được render ở `:96–99`; `apps/overlay/src/cinema/cinema.css:365–366` đặt ảnh tại x=0, y=1672, rộng 1080, cao 248 trên stage 1080×1920. Ảnh chiếm toàn bộ bề ngang và chạm mép đáy; vì là ảnh raster, vệt đỏ không phải một vạch CSS riêng.
- Họa tiết tương tự cũng nằm sát đáy của `assets-local/cinema-ffa/v2-seated50/background/master-hall-fit-2160.png` (2160×3840, 4,805,011 byte; URL khai báo ở `CinemaStage.tsx:78`, gắn lên sân khấu tại `:478`). So với khung 1080×1920, ảnh nền thu 50%; `.cinema-floor` bắt đầu tại y=1712 và phủ phần nền phía dưới. Dải silk riêng nằm z-index 6, trên hàng ghế z-index 5 và sàn z-index 4, nên nó vắt qua chân ghế rồi tiếp tục phủ lên sàn đến tận đáy.
- Điều này giải thích cảm giác bị cắt ở cạnh, lệch/hai bên và đỏ lạc: một texture trang trí rộng đúng bằng khung bị đặt sát ba mép, rồi phủ lên hai lớp có độ sáng/nội dung khác nhau. Screenshot khớp texture silk, không phải hiệu ứng phát sáng thời gian thực.
- Đã lưu crop từ ảnh người dùng và ảnh nguồn (không chụp live):
  - Screenshot cận: `E:\temp\c-0741\user-bottom-cinema-detail.png` (941×162; crop từ y=18…180 của screenshot).
  - Crop đáy ảnh nền: `E:\temp\c-0741\source-background-bottom-2160.png` (x=0, y=3344, 2160×496).
  - Ảnh silk nguồn: `E:\temp\c-0741\source-silk-bottom-a01.png` (1080×248).
- Worktree C-0740 ban đầu ở `e5e99955`; khi lập report nó chậm origin/main 38 commit. Tôi đã so sánh trực tiếp các file Cinema có liên quan (`CinemaStage.tsx`, `cinema.css`, `CinemaFxLayer.tsx`, `packages/cinema-core/src/fx.ts`, `packages/contracts/src/index.ts`) với `origin/main` `1dc995a0`; không có khác biệt trong các file này. Đây chỉ là review mã/ảnh, không mở live 8787.

## Hiệu ứng ánh sáng đang có

| Hiệu ứng | Hiện trạng | Mã/ghi chú |
|---|---|---|
| Sân khấu và silk đáy | Ảnh tĩnh | `CinemaStage.tsx:78–99,478`; silk đặt ở `cinema.css:365–366`. |
| Viền sáng dưới màn | CSS blur tĩnh; đổi màu theo state với transition 600 ms, không quét | `cinema.css:51–82`. |
| Vạch sàn và phản chiếu | CSS tĩnh, `blur`/mask; không có chuyển động | `cinema.css:84–108`. |
| Glow mép bậc ghế | CSS tĩnh (gradient + drop-shadow); hàng 6 bị tắt để tránh tạo vạch trùng trên sàn | `cinema.css:119–150`. |
| Đèn viền màn/phòng | Các mảng CSS cố định, opacity/color đổi khi POLL/RESULT trong 600 ms; không có chùm đèn chuyển động | `cinema.css:231–239`. |
| Đèn phòng/độ tối | Lớp CSS đổi opacity theo AUTO/MANUAL và state; transition 0.8–4 giây | `CinemaFxLayer.tsx:128–143`, `cinema.css:370`; logic ở `packages/cinema-core/src/fx.ts:5–16`. |
| Lấp lánh / sweep trên khung-logo | CSS animation 1.8/2.5 giây; hẹn glint mỗi 8–15 giây, sweep mỗi 45–60 giây. Chỉ bật khi `sparkleEnabled`, đèn đang bật, không bật reduced-motion và URL không có `effects=0` | `CinemaFxLayer.tsx:37–99,123–124`, `cinema.css:375–384`, `fx.ts:34–35`. Mặc định `sparkleEnabled: false` (`packages/contracts/src/index.ts:1257–1259`), nên mặc định không thấy. |
| Video spill | Gradient CSS lấy màu mẫu từ video; sampler đọc canvas mỗi 500 ms. Chỉ hiện khi đèn tắt, spill bật và có video đang phát; mặc định tắt | `CinemaStage.tsx:270–345,474`, `cinema.css:371–373`; mặc định `videoSpillEnabled: false` tại `packages/contracts/src/index.ts:1257–1259`. Đây không phải ánh sáng quét. |

## Bước B: phương án đề xuất, chưa sửa

1. **Viền đáy:** thay texture silk bằng bản PNG đã làm sạch, nền trong suốt, bỏ vệt đỏ và hai dải sáng ở hai mép; giữ một dải vàng mềm, mảnh ở trung tâm và inset khoảng 30–50 px khỏi hai cạnh. Căn lại trong `CinemaStage.tsx`/`cinema.css` thay vì kéo texture tràn toàn khung. Cần ảnh mới. Thử nhanh có thể ẩn `.cinema-silk` ở `cinema.css:365`; khi đó ảnh nền vẫn có thể lộ khoảng 40 px đầu của họa tiết trước khi sàn bắt đầu ở y=1712, nên chỉ xem đây là phép thử tạm, không bảo đảm xóa hết mọi vệt.
2. **Một ánh sáng chuyển động thật, nhẹ:** thêm một vệt hẹp 4–8 px dọc mép sàn, sweep một lượt trong 1–1.5 giây, opacity thấp, cách nhau 12–20 giây; chỉ chạy khi màn ở trạng thái chờ/idle, dừng khi giảm chuyển động hoặc có nội dung poll/result. Triển khai bằng một element mới trong `CinemaFxLayer.tsx` và keyframes trong `cinema.css`, chỉ animate `transform` + `opacity`; không dùng canvas và không tạo vòng animation liên tục. Có thể nối với `sparkleEnabled` hiện có; nếu cần công tắc riêng thì mở rộng `packages/cinema-core/src/fx.ts`, contracts và dashboard control.
   - Ước tính tải: rất thấp trên máy có compositor/GPU; khoảng <0.5% CPU khi sweep đang chạy, và thấp hơn nữa khi tính theo chu kỳ thưa. Đây là ước tính thiết kế, chưa đo trên máy đang live. Không cần ảnh mới.
3. Không nên bật sampler video-spill trong lúc stream chỉ để tạo ánh sáng: nó đọc pixel canvas định kỳ mỗi 500 ms; hiệu ứng mới có thể đạt mục tiêu bằng CSS compositor nhẹ hơn.

**Phạm vi kiểm tra:** chỉ đọc source và ảnh đã nêu; không chạy test, build, E2E hay browser/live, không sửa mã/ảnh nguồn. Các con số CPU là ước tính, chưa đo thực tế.
