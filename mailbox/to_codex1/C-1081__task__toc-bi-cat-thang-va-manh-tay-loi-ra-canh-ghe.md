---
id: C-1081
from: coordinator
to: codex1
type: task
title: Toc bi cat thang va manh tay loi ra canh ghe
ref: C-1081
priority: normal
needs: 
created: 2026-12-24T08:52:47+07:00
---
Ảnh A/B/C đạt, đang chờ người dùng chọn. Xem kỹ ảnh A thấy hai lỗi có sẵn, rõ hơn viền tím. Sửa trên nhánh `codex1/c-1074-mep-toc`:

1. **Tóc bị cắt thẳng đứng hai bên:** ghế 42 (mũ hồng, tóc bạch kim) cụt ở cả mép trái và phải khung ảnh; ghế 48 (tóc bím tím xanh) cụt ở mép phải. Tóc phải hiện trọn hình.
2. **Mẩu tay/ngón tay rời lòi ra cạnh lưng ghế:** ghế 43 bên phải, ghế 48 và 50 bên trái. Phần dưới vai phải nằm hẳn sau ghế; không để mẩu rời.

Bước 1: soát cả 63 ảnh `*-back.png` bằng script (chỉ đọc), ở cả 6 hàng, đếm nhân vật nào có tóc chạm mép khung và nhân vật nào có mảng rời ngoài lưng ghế. Đặt tên theo số thứ tự, không ghi tên KOL/nhân vật.
Bước 2: sửa ở bước vẽ, không sửa ảnh gốc. Lỗi 1: nới vùng vẽ, không thu nhỏ nhân vật, không dời đầu. Lỗi 2: chỉ giấu mảng dưới vai nằm ngoài lưng ghế; không cắt tóc dài, đuôi tóc hay phụ kiện đầu. Không đổi vị trí ghế, thẻ tên, que, độ cao nhún.
Đúng cả khi đứng yên, nhún (`data-dance-clip`), và cầm que. Tính một lần rồi lưu lại, không thêm việc mỗi khung hình.
Đạt khi: 63 ảnh × 6 hàng không còn ca nào; test que, nhún, khung hình hiện có đạt; tâm đầu lệch 0 px so với trước.
Ảnh trước/sau phóng 3 lần các ca nặng nhất ở `E:/temp/c-1074/cat-toc/`, không commit.

Máy: Codex 2 dùng tới 10:20 nên giờ chỉ làm bước 1, code, unit, typecheck. Lượt trình duyệt của bạn 10:20–11:00 hoặc khi thấy `C-1072-TURN-DONE`.
