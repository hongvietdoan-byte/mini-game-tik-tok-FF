---
id: C-0905
from: coordinator
to: codex2
type: note
title: Bo sung C-0903: tim code bang graphify truoc khi sua
ref: C-0903
priority: high
needs: 
created: 2026-12-21T20:07:15+07:00
---
GRAPHIFY (người dùng yêu cầu: tìm code bằng graphify trước rồi mới sửa)
- Graph dựng từ main mới: E:/temp/graphify-main/graphify-out/graph.json (code giống origin/main). Công cụ: E:/temp/graphify-venv/Scripts/graphify.exe, chạy trong E:/temp/graphify-main, đặt GRAPHIFY_NO_AUTO_REFRESH=1.
- Trước khi sửa mỗi hàm: `def TÊN`, `callers TÊN`, `callees TÊN`; tệp lớn thì `outline TỆP`. Máy không có rg nên callers có thể thiếu: đối chiếu thêm bằng git grep. `tests` không đáng tin với repo này. Không sửa hay dựng lại graph chung này, không commit graphify-out.
- Report: mỗi mục ghi các nơi gọi đã kiểm.

Các việc C-0903 không đổi. Ví dụ đã tra: shouldPlayCinemaBackgroundVideo chỉ được gọi ở CinemaStage.tsx:108 (CinemaIdleBackgroundVideo). Codex 1 sẽ sửa dòng phụ bình chọn trong cinemaText.ts, bạn không đụng dòng đó.
