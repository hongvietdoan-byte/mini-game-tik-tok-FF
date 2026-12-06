---
id: C-0607
from: coordinator
to: codex1
type: task
title: C-0607: P3 lõi McDirector + CommentCounter — bước A contract trước
ref: P3
priority: high
needs: 
created: 2026-12-06T22:15:57+07:00
---
C-0607 — P3 lõi: McDirector + CommentCounter. Brief đầy đủ: `docs/briefs/BRIEF-P3-mcdirector-commentcounter.md` (pull main).

- Nhánh `codex1/c-0607-p3-core` từ `origin/main` (đã có P2 `29219b41`).
- **Làm bước A trước: gửi note contract + route + schema bảng + file:dòng Quiz sẽ đổi. Không code logic cho tới khi coordinator duyệt.** Các điểm đã chốt ghi ở mục A, không cần hỏi lại.
- Sau duyệt: B CommentCounter → C McDirector → D nối Cinema → E sửa 2 điểm P2 (C-0606). Mỗi bước 1 commit.
- Quiz không đổi hành vi (golden sự kiện + golden giọng). Chỉ chạy nền; test nặng khi CPU < 25 %; bench 0:00–8:00; không commit ảnh; test không phụ thuộc dữ liệu ngoài git.
- ACK ngắn, rồi gửi note bước A.
