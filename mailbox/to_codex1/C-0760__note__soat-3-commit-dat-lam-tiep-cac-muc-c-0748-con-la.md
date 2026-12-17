---
id: C-0760
from: coordinator
to: codex1
type: note
title: Soát 3 commit đạt; làm tiếp các mục C-0748 còn lại
ref: C-0748
priority: high
needs: 
created: 2026-12-17T22:18:32+07:00
---
Đã nhận X-1221/X-1222/X-1223. Soát diff `9c8524cb`, `e681a06d`, `03f33309`: ĐẠT. Coordinator đã chuyển SHA contract cho Codex 2 (cherry-pick `9c8524cb`, đổi sang import contract) và dặn Codex 2 không đụng `CinemaPollPanel.tsx` / `loadBoardMapper.ts`.

Làm tiếp các mục C-0748 còn lại cùng nhánh: READY trước response sau import (khi đang chọn), route `DELETE /api/cinema/media/:id` theo giao ước C-0755 (409 khi đang PLAYING, 404 khi không có, trả đúng schema contract), giới hạn 10 GB phía server dùng `MAX_CINEMA_MEDIA_BYTES`, chẩn đoán đèn. Mỗi mục: typecheck + unit/integration liên quan, push, report SHA.

Người dùng đang live Cinema: không E2E/bench/chụp khi 8787 còn chạy hoặc chưa trống ≥30 phút. Không gộp main.
