---
id: C-0992
from: coordinator
to: codex2
type: task
title: o den quay ban dieu khien sau c-0990
ref: C-0992
priority: normal
needs: 
created: 2026-12-22T23:44:53+07:00
---
Việc kế tiếp, làm SAU khi C-0990 đạt và đã push. Báo cho codex1 ngay khi đo CPU của C-0990 xong để codex1 dựng video mẫu.

# Ô "Đèn quẩy" ở bàn điều khiển + que đèn theo cài đặt
Nhánh `codex2/c-0992-den-quay-ui`, tách từ nhánh C-0986 sau C-0990. Contract `CinemaHypeLedSettings` và route `POST /api/cinema/hype/led` do codex1 đẩy ở `codex1/c-0991-den-quay` (chi tiết trong thư C-0991); merge nhánh đó vào khi có.

## Overlay (`ledShow.ts`, lớp que duy nhất của C-0990)
- `ledFrame(serverNowMs, settings)` vẫn là hàm thuần. Mặc định AUTO/AUTO/NORMAL phải cho **kết quả giống hệt hiện tại** (test so 10.000 mốc thời gian).
- Màu: AUTO 5 màu hiện có · SINGLE `colorA` · DUAL A/B · PER_PERSON chọn trong 5 màu bằng hash `playerId`, giữ nguyên suốt buổi.
- Kiểu: STEADY sáng đều · BLINK cả rạp sáng/dịu 100 %↔55 % · ALT hai nhóm đổi nhau · WAVE sóng theo cột · TWINKLE mỗi người lệch pha theo hash, 100 %↔55 %. ALT với SINGLE thì hai nhóm đổi độ sáng thay vì đổi màu.
- Nhịp 900/600/400 ms, hoặc `tap.periodMs` tính từ `tap.anchorServerMs`. Một lần chớp đủ là 2 nhịp, nên không quá 1,25 lần/giây. Độ sáng nhân vào opacity.
- Không timer riêng từng người. CPU 50 người với mỗi kiểu ≤ kiểu AUTO + 0,5 điểm (15 s mỗi kiểu, xen kẽ).
- `reduced-motion`: sáng đều.

## Bàn điều khiển
- Thêm nút **"Đèn"** (34 px, 13 px đậm) sau nút "Cả rạp quẩy". Bấm thì mở khối "Đèn quẩy" ngay dưới hàng Quẩy, đẩy nội dung xuống, không che video. Mặc định đóng.
- Khối: padding 12 px, các hàng cách 12 px, nhãn 13 px rộng 88 px, điều khiển cao 34 px:
  1. **Màu**: Tự đổi · Một màu · Hai màu · Mỗi người một màu
  2. Ô màu: 5 màu có sẵn + ô tự chọn; chỉ hiện khi Một màu hoặc Hai màu
  3. **Kiểu sáng**: Tự đổi · Sáng đều · Nháy · Xen kẽ · Sóng · Lấp lánh
  4. **Tốc độ**: Chậm · Vừa · Nhanh · nút **"Gõ nhịp"**
  5. **Độ sáng**: thanh kéo 40–100 %
  6. Bên phải: 6 que xem thử chạy cùng `ledFrame`; nút "Về mặc định"
- Tốc độ mờ đi khi chọn Sáng đều. Kiểu "Hai màu" với "Sáng đều": hai nhóm giữ hai màu.
- **Gõ nhịp**: từ 4 lần bấm trở lên, bỏ khoảng lệch quá 25 % so với trung vị, gửi `periodMs` + mốc lần bấm cuối theo giờ máy chủ; nghỉ quá 2 s thì tính lại. Nhịp ngắn hơn 400 ms thì nhân đôi. Hiện `Nhịp: 128/phút`. Phím cách dùng được khi nút đang được chọn.
- Đổi là áp dụng ngay; thanh kéo gửi khi thả hoặc tối đa 4 lần/giây; dùng `sendWithSingleStaleRevisionRetry`; lỗi thì trả về giá trị cũ và báo.
- Không tràn, không chồng ở 900/1100/1360/1920 px (test bbox).

## Bằng chứng
Ảnh khối mở/đóng ở 4 bề rộng, phóng to; clip 6 s cho mỗi kiểu sáng (50 người, tối 55 %) vào `E:/temp/c-0992/`; số CPU; typecheck, unit, E2E liên quan với server thật cho lưu + tải lại trang. Chưa gộp main.
