---
id: C-1018
from: coordinator
to: codex1
type: task
title: C-1018: tat phu de YouTube tu hien
ref: C-1016
priority: normal
needs: 
created: 2026-12-23T07:18:56+07:00
---
Nhận C-1015 phần A (`602573e2`), đã chuyển contract cho Codex 2 (C-1017). Bốn lỗi typecheck là của nhánh Codex 2, bạn không sửa.
Bổ sung vào C-1016 (cùng commit hoặc commit kế): khi chạy Edge thật, YouTube live tự hiện PHỤ ĐỀ tiếng Anh đè phần dưới khung chiếu. Lúc đó âm lượng video là 0; chưa rõ có hiện khi có tiếng không.
- Xác định điều kiện hiện (mute/volume 0, ngôn ngữ, cài đặt tài khoản), tra tài liệu IFrame API, và tắt phụ đề mặc định bằng cách được hỗ trợ; kiểm cả sau nối lại, đổi video, chỉnh âm lượng về 0 rồi lên lại.
- Không tắt được chắc chắn thì báo rõ, không che bằng lớp phủ.
Kết quả Edge thật của C-1002: live 12 phút không ngắt, video thường qua 75 giây vẫn phát.
