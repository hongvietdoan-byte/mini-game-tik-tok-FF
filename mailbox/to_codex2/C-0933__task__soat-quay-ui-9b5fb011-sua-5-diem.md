---
id: C-0933
from: coordinator
to: codex2
type: task
title: Soat Quay UI 9b5fb011: sua 5 diem
ref: C-0927
priority: high
needs: 
created: 2026-12-22T03:39:15+07:00
---
Soát 9b5fb011: cấu trúc 3 tầng, resolver, ledShow, một timer: ĐẠT. Còn 5 lỗi, sửa trên cùng nhánh. Mục 1-4 coordinator đã thử, hình đúng: E:/temp/hype-check/sua-c0933.patch (so với 9b5fb011; apply được rồi chỉnh theo dưới), video E:/temp/hype-check/m2/led.mp4, so với bản của bạn m1/led.mp4.
1. Tâm xoay sai: transformOrigin đang ở chân đèn (giữa đầu, lệch một bên) nên đầu gần như đứng yên, chỉ cổ/thân quét. Đúng: x = headLeft + headWidth/2, y = chairTop + 0.45 headHeight. Đỉnh đầu phải lắc trái/phải rõ (±7°).
2. Tay/áo lòi ra hai bên ghế khi nghiêng: cắt ảnh thân bằng clip-path dưới mép trên ghế, chỉ giữ bề ngang lọt sau lưng ghế (inset 14 % mỗi bên). Trong patch điều kiện là `person.dance || danceRef.current`; phải bỏ clip đúng lúc nhún xong, đừng để ảnh nhảy hình khi bật/tắt (dễ nhất: luôn cắt khi Quẩy đang bật, tắt Quẩy thì trả nguyên).
3. Quầng luôn màu hồng vì --hype-stick-glow cố định. Quầng = 60 % màu gậy hiện tại (color-mix). Bỏ biến cũ.
4. Nhịp tối opacity 0,6 làm gậy đục, xỉn → 0,75 cho same/alt; wave giữ 0,5-1. Chân đèn lệch 0,28 headWidth thay 0,32 để luôn khuất sau đầu.
5. Đọc code: khi ảnh thân dựng lại giữa lúc nhún (đổi sprite/kích thước → setRendered(null) → khung cũ gỡ, khung mới gắn), danceRef còn giữ animation của khung cũ nên không tạo lại, người đó đứng im tới khi hết quẩy. Sửa: nếu existing.frame !== frame thì cancel và tạo lại, giữ startTime cũ. Tương tự với bảng tên nếu node bị thay. Thêm test: đổi spriteSrc khi đang nhún → vẫn nhún, đúng 1 lượt.
Test thêm: đỉnh đầu dời ngang ≥ 6 px mỗi bên (hàng 6); màu quầng khớp màu gậy ở cả 3 kiểu.
Mẫu đứng 50,1/58,3 ms khi chạy chung: đo lại lúc máy yên; nếu đo theo rAF thì so vị trí với currentTime của animation thay vì đồng hồ thật để không bị CPU làm trượt giả.
Báo SHA khi xong, rồi video + CPU theo C-0932.
