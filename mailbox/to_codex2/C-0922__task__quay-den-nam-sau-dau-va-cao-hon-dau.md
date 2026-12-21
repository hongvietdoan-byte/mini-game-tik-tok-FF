---
id: C-0922
from: coordinator
to: codex2
type: task
title: Quay: den nam sau dau va cao hon dau
ref: C-0916
priority: high
needs: 
created: 2026-12-22T01:45:19+07:00
---
Người dùng chốt: đèn cầm TRƯỚC MẶT nhân vật, mà ta nhìn từ sau lưng → đầu/tóc phải che đèn, và đèn phải CAO HƠN đầu. Thay vị trí/chiều cao/góc lắc gậy ở C-0916 mục 1. Các mục 2, 3, 4 của C-0916 giữ nguyên. Ảnh vừa chụp trong E:/temp/c-0916-hype đang vẽ gậy đè lên tóc: chưa đạt.

Coordinator đã dựng thử và nhìn được: mẫu E:/temp/hype-check/l1/b1.png (biến thể "b"), diff E:/temp/hype-check/gay-sau-dau.patch (chỉ tham khảo; bỏ tham số thử `stk`, không apply nguyên file). `renderHeads` trong AudienceView:
1. Thứ tự DOM trong mỗi hàng: vẽ gậy TRƯỚC, đầu SAU (cùng z-index 1). Đầu đè gậy, ghế đè cả hai, bảng tên vẫn trên cùng.
2. stickTop = max(headTop - headHeight * 0.42, 994) (994 để hàng 1 không chạm thanh Độ cháy y 951-987); đáy = chairTop + headHeight * 0.2; stickHeight = đáy - stickTop.
3. Lắc không đối xứng, vào trong là chính: từ -8° đến +3° (mẫu đang -12°, làm đầu gậy chui sau bảng tên). glowPad = blur.
   out = sin(3°) * stickHeight + stickWidth / 2 + blur
   tâm = min(chairLeft + chairWidth - out, headLeft + headWidth * 1.04)
4. Màu lõi trắng như C-0916 mục 2.
Đạt khi (đo cả 6 hàng, hai đầu góc lắc):
- chỗ gậy giao với đầu, elementsFromPoint trả về đầu ở trên gậy (tạm bật pointer-events trong test);
- đỉnh gậy cao hơn headTop, riêng hàng 1 chịu kẹp 994; không giao thanh Độ cháy;
- đáy gậy bị ghế che; quầng không vượt mép phải ghế;
- hàng 6: phần nhìn thấy của gậy ≥ 45 % chiều cao.
Chụp lại đủ ảnh party + một người gõ đèn vào E:/temp/c-0916-hype/, ghi đè ảnh cũ. Báo SHA chung với C-0916 + C-0921.
