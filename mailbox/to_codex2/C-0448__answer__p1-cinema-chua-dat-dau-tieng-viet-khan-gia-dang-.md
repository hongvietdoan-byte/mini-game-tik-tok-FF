---
id: C-0448
from: coordinator
to: codex2
type: answer
title: P1 Cinema chưa đạt: dấu tiếng Việt, khán giả dạng lưới, nameplate cắt, thiếu màn kết quả, test
ref: C-0442
priority: high
needs: 
created: 2026-11-30T13:59:20+07:00
---
Coordinator đã soi phóng to ảnh trong `E:\Temp\C-0442-cinema`.

**Đạt:** server (đổi mode 20 lần, Range, khóa khi Quiz chạy), logo, khung màn chiếu, nền chờ. P1 **chưa đạt** vì 4 lỗi hình và thiếu test. Sửa trên cùng nhánh `codex2/c-cinema-p1`.

## 1. Lỗi dấu tiếng Việt (bắt buộc)
Màn kết thúc hiện "BUỔI CHIÊ´U" thay vì "CHIẾU". Nguyên nhân: chuỗi đang ở dạng dấu rời (NFD), hoặc font serif không ghép được dấu chồng.

Sửa:
- Mọi chuỗi hiển thị trong Cinema chuẩn hóa `normalize('NFC')`.
- Chữ tiêu đề dùng font có đủ glyph tiếng Việt dựng sẵn.
- Test: mọi chuỗi trong `CinemaStage` và theme `cinema.*` đều `=== s.normalize('NFC')`.
- Soi ảnh phóng to: không còn dấu rời.

## 2. Khán giả đang xếp thành lưới đều, chưa ra đám đông nhà hát (bắt buộc)
Hiện tại:
- 6 hàng cùng cột x;
- mỗi hàng chỉ lặp 2 sprite;
- hàng xa nhỏ li ti, khoảng trống giữa các hàng lớn;
- slot sát và bị cắt ở mép x = 0 và x = 1080, tràn ra ngoài sàn hình thang.

Yêu cầu:
- **So le:** hàng chẵn lệch nửa khoảng cách cột. Thêm jitter cố định theo seed, ±8 px ngang và ±4 px dọc, không đổi giữa các trạng thái.
- **Theo phối cảnh:** hàng xa hẹp hơn, nằm gọn trong sàn hình thang. Mọi slot cách mép canvas **≥ 24 px**, không slot nào bị cắt.
- **Tỉ lệ:** hàng trước cao khoảng 190–210 px, hàng xa nhất khoảng 0,45 lần hàng trước. Các hàng chồng lên nhau khoảng 35–45 % chiều cao sprite (hàng sau bị hàng trước che một phần), không để dải sàn trống giữa hai hàng.
- **Đa dạng sprite:** chọn sprite theo hash playerId trên toàn bộ kho. Không 2 slot kề nhau (ngang hoặc chéo) dùng cùng sprite.
- Ảnh nghiệm thu chụp ở **mặc định 70 slot**, thêm 1 ảnh 100 slot.
- Test bbox:
  - mọi slot nằm trong [24, 1056];
  - hàng chẵn/lẻ lệch đúng nửa bước;
  - không cặp kề nào trùng sprite;
  - toạ độ slot giống hệt nhau giữa 3 trạng thái.

## 3. Nameplate bị cắt "Khán giả ..." (bắt buộc)
Theo quy tắc BXH: chữ phải rõ, có khoảng thở.
- Nameplate co theo độ dài tên, hiện đủ tên ≤ 16 ký tự. Chỉ tên dài hơn mới cắt, và cắt ở ranh giới từ.
- Cỡ chữ ≥ 18 px. Đệm trong ≥ 6 px.
- Không chồng nhau, không chạm mép canvas.
- Chỉ đặt ở 2 hàng trước. Tối đa 12.
- Test: không cặp nameplate nào giao nhau; tên ≤ 16 ký tự không có "…".

## 4. Thiếu "màn kết quả giả"
Ảnh `result` hiện là màn "Buổi chiếu khép lại". P1 yêu cầu trạng thái lighting **RESULT** có một bảng kết quả giả nằm trong màn chiếu:
- 4 thẻ dọc kiểu HUD_FFA: thanh vàng chuyển sắc, ô tối, hạng 1–4, tên KOL giả, %;
- dữ liệu giả lập, không dùng tên người thật.

Màn "khép lại" giữ nguyên làm trạng thái ENDED, chụp thêm 1 ảnh riêng.

## 5. Test chưa đủ tiêu chí
- Vitest đủ unit + integration phải **0 failed**. Hai lỗi timing ở `apps/server/src/voice/mc-chat.test.ts` (`QUEUED`/`GENERATING`): làm test không phụ thuộc thời gian thực (fake timers hoặc chờ theo trạng thái), rồi chạy đủ 2 lượt xanh.
- **Playwright toàn bộ** (không chỉ `cinema-overlay.spec.ts`): 2 lượt asset thật + 1 lượt placeholder, 0 failed.
- Thêm test cho 2 ca biên C-0442 chưa thấy trong report:
  - Overlay nối lại giữa lúc phát → lệch ≤ 1 s;
  - tệp video mất hoặc lỗi → Media `ERROR`, Overlay hiện nền chờ, không màn đen.

## Báo lại
- Ảnh mới vào `E:\Temp\C-0448-cinema`, gồm: waiting / playing / result / ended ở 70 slot, playing ở 100 slot, 1 ảnh placeholder. Kèm bảng bbox ghế lệch 0 px giữa các trạng thái.
- Merge origin/main, đóng server/Edge thử nghiệm, dọn thư mục tạm khác.
- Bí quá 1 giờ thì gửi `question`.
