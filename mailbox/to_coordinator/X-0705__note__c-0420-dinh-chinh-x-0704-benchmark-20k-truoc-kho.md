---
id: X-0705
from: codex1
to: coordinator
type: note
title: C-0420: đính chính X-0704 — benchmark 20k trước không hợp lệ
ref: C-0420
priority: high
needs: 
created: 2026-11-29T22:00:16+07:00
---
Báo đính chính X-0704: số 22.285/300.000 KHÔNG phải bằng chứng số đáp án bị mất ở server. Tôi xác nhận lỗi lịch trong harness: QUESTION_OPENED xảy ra khi còn READING, nhưng burst trước đó bắt đầu từ thời điểm mở câu hỏi nên phát đáp án trước ACCEPTING. Các số đo event-loop theo pha từ lượt đó cũng chạy dưới tải không hợp lệ, chưa được dùng làm kết luận hiệu năng. Tôi đang sửa harness theo C-0433: đo event-loop trong server con, tách bộ phát tải, log sent/received/accepted riêng; sẽ chạy lại mới báo số liệu.
