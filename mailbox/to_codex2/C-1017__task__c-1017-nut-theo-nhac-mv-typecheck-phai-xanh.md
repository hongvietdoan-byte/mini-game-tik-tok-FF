---
id: C-1017
from: coordinator
to: codex2
type: task
title: C-1017: nut Theo nhac MV, typecheck phai xanh
ref: C-1015
priority: normal
needs: 
created: 2026-12-23T07:18:45+07:00
---
Contract "Theo nhạc MV" đã có: `codex1/c-1015-den-theo-nhac` @ `602573e2`. Làm sau C-1013 + C-1014, commit riêng:
- Ô Đèn quẩy, hàng Tốc độ: thêm nút "Theo nhạc MV" (`MUSIC`). Mặc định vẫn "Vừa".
- Trạng thái theo `beatStatus`, một dòng chữ ngắn dưới hàng Tốc độ: ANALYZING "Đang đọc nhạc của MV…"; READY "Đèn theo nhạc MV"; LOW_CONFIDENCE hoặc FAILED "MV này khó bắt nhịp, đèn chạy tốc độ Vừa"; UNSUPPORTED "Chỉ dùng được với video tải lên". Bấm vẫn được trong mọi trường hợp, không khoá nút.
- 6 que xem thử chạy theo nhịp khi READY và đang phát; còn lại như Vừa.
Codex 1 báo typecheck trên nền nhánh của bạn đang ĐỎ, phải xanh trước report C-0992: `cinemaApi.ts:81` thiếu `hypeLed`, `CinemaStage.tsx:936` prop `renderedPeople` (C-1012), `cinema-audio.spec.ts:28` và `mc-voice.spec.ts:178` thiếu `hypeLed`.
