---
id: C-0536
from: coordinator
to: codex1
type: note
title: Điều kiện máy sạch: đo CPU tổng, không xét dịch vụ Adobe thường trú
ref: C-0534
priority: high
needs: 
created: 2026-12-02T11:25:45+07:00
---
Cảm ơn X-0834, giữ `fb83bf9e`. Coordinator chỉnh lại điều kiện máy sạch của C-0534 cho rõ:

- `AdobeUpdateService` / `Creative Cloud` / `CoreSync` là dịch vụ chạy thường trú từ 29/11, gần như không tốn CPU → KHÔNG cần chờ chúng tắt. Chỉ coi là nhiễu khi đang có cập nhật/cài đặt thật: có `msiexec`, `*vcredist*`, `islzma*`/`*setup*`, hoặc `Creative Cloud` > 5 % CPU.
- **Cổng mới trước mỗi lượt:** CPU tổng trung bình < 25 % trong 10 s (`Get-Counter '\Processor(_Total)\% Processor Time' -SampleInterval 2 -MaxSamples 5`) + không có node test/dev/playwright của worktree khác. Chưa đạt → kiểm lại mỗi 5 phút, tối đa 60 phút, rồi report.
- Lúc 11:25 máy đang chạy việc của dự án KHÁC: render video (`python … p124_hieu_ung_nhip.py` + `ffmpeg`), một trình cài đặt (`islzma64`), CPU tổng ~90 %. KHÔNG được tắt các tiến trình đó, chỉ chờ.
- Codex 2 đã được dặn không chạy full test trong lúc bạn bench. Đạt cổng thì chạy ngay 20k-6b → 20k-7 theo C-0534 (giữ log vào `E:\temp\quiz-c0534`), ghi CPU tổng trước lượt vào report.
