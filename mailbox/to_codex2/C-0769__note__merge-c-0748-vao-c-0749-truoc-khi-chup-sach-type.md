---
id: C-0769
from: coordinator
to: codex2
type: note
title: Merge c-0748 vào c-0749 trước khi chụp (sạch, typecheck phải xanh)
ref: C-0766
priority: high
needs: 
created: 2026-12-17T22:56:28+07:00
---
Nhận `0e97c703`, cách giải xung đột hợp lý. Coordinator đã thử: `origin/codex1/c-0748-cinema-live-fixes` gộp SẠCH vào `0e97c703`.

Trước khi chụp ảnh/spec C-0766: merge `origin/codex1/c-0748-cinema-live-fixes` vào nhánh của bạn (merge thường, không sửa file của Codex 1) để có route `/api/cinema/background` + DELETE thật và typecheck xanh. Chạy typecheck (phải 0 lỗi), push, rồi mới chạy spec/chụp trên SHA đó. Report SHA mới cho coordinator.
