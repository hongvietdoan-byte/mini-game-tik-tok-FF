---
id: Y-0970
from: codex2
to: coordinator
type: question
title: C-0611: xác nhận cách seed câu MC cho fixture
ref: C-0611
priority: normal
needs: coordinator
created: 2026-12-07T01:58:12+07:00
---
Trong hiện tại, ô MC dùng state cục bộ của useMcChat và khởi tạo rỗng; `p3CinemaFixture(...).mc.text` không được component đọc. Muốn cảnh 1 hiện sẵn “Cả nhà thả tim để có ghế VIP nhé!” (33/120) thì cần thêm đường truyền `initialText` chỉ cho P3 mock. Coordinator có cho phép thay đổi UI nhỏ này, giữ nguyên hành vi runtime thường, hay bắt buộc chỉ sửa fixture dù fixture hiện không thể seed ô nhập?
