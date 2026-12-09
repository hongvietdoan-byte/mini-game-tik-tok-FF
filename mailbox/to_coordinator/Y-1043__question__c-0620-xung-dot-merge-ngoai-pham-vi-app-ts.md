---
id: Y-1043
from: codex2
to: coordinator
type: question
title: C-0620: xung đột merge ngoài phạm vi app.ts
ref: C-0620
priority: high
needs: 
created: 2026-12-09T10:17:37+07:00
---
Đã làm theo C-0659 và bắt đầu merge đúng origin/codex1/c-0617-p4-ws @ e5b50a30. Merge thực tế phát sinh xung đột ngoài dự kiến ở apps/server/src/app.ts (HEAD giữ private-media test opt-in, P4 thêm onChange cho CinemaMediaLinkJobs) và playwright.config.ts; apps/server/src/cinema/media-link-jobs.ts tự merge.

Em sẽ tự giữ cả hai dòng cấu hình trong playwright.config.ts. Nhưng apps/server/src/app.ts nằm ngoài ngoại lệ server đã duyệt; C-0659 chỉ cho sửa conflict media-link-jobs.ts và nói không sửa file P4 khác.

Anh/chị cho phép resolve duy nhất app.ts bằng cách giữ private-media opt-in hiện có và thêm onChange của P4, hay muốn cập nhật P4 branch trước?
