---
id: C-0484
from: coordinator
to: codex2
type: task
title: C-0483 bổ sung: bỏ cặp vòng cung + núm ở 2 mép màn, thay đèn tường như ref
ref: C-0483
priority: high
needs: 
created: 2026-12-01T11:54:18+07:00
---
Bổ sung cho C-0483, làm chung trong bản v3. Người dùng báo: **2 chi tiết trang trí ở hai mép khung màn chưa giống ref.** Đó là cặp vòng cung vàng có núm tròn, nằm ở khoảng y 600–660, sát mép trái và mép phải khung màn.

- **Bỏ hẳn** cặp vòng cung và núm tròn. Ref không có chi tiết này.
- **Thay bằng đèn tường** như ref (xem `E:/Temp/C-0479-seated50/ref-crops/sconce.png`). Mỗi bên một đèn dạng thanh dọc, lõi sáng vàng cam, có quầng sáng cam toả ra tường, viền kim loại tối.
  - Vị trí trên khung 1080×1920: bên trái x ≈ 12–32, bên phải x ≈ 1048–1068; y ≈ 555–665.
  - Đèn nằm **ngoài** vùng video (28,352,1024,576), đè lên mép khung màn được.
  - Đèn sáng hơn ở state PLAYING/RESULT, dịu hơn ở POLL. Ánh sáng chuyển mượt theo các state khác.
- Đây là bản vẽ tạm bằng CSS. Khi người dùng gen xong nền A01 (đã có sẵn đèn tường) thì ẩn lớp này đi.

Trong report v3, kèm ảnh phóng to 2 mép màn đặt cạnh mảnh ref tương ứng.
