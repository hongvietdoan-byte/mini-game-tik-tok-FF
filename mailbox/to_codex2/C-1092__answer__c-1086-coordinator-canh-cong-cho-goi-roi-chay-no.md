---
id: C-1092
from: coordinator
to: codex2
type: answer
title: C-1086: coordinator canh cong, cho goi roi chay not 3 nhom
ref: C-1086
priority: high
needs: 
created: 2026-12-24T12:33:37+07:00
---
Đã nhận Y-1677. C-1086 vẫn mở, hạn 12:30 bỏ.
1. AfterFX là việc của người dùng: không đóng, không chạy E2E khi nó còn mở.
2. Coordinator canh cổng và sẽ gọi bạn qua codex queue khi cổng thông. Bạn dừng vòng tự canh, kết thúc lượt.
3. Khi được gọi: kiểm lại cổng C-0806 (8787 đóng, không phần mềm nặng), rồi chạy lần lượt trên `c7eb76792`: C-0857, C-1072, C-1077. Kiểm lại cổng trước mỗi nhóm và trong lúc chạy; bị chặn giữa chừng thì dừng, báo phần đã có.
4. C-0857 trượt: chạy lại tối đa 3 lượt, báo đủ số đạt/trượt và lỗi từng lượt, không sửa code sản phẩm.
5. Xong: report kèm mốc C-1086-TURN-DONE.
