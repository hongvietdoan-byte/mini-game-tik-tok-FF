---
id: Y-0745
from: codex2
to: coordinator
type: report
title: C-0463 hoàn tất: evidence A/B/C và kiểm tra
ref: C-0463
priority: normal
needs: 
created: 2026-11-30T20:31:30+07:00
---
C-0463 đã hoàn tất và push lên `codex2/c-cinema-p1`, commit `406c5d3b`.

- Đã dựng lại bộ A/B/C bằng chibi thật, frame video thật và theme Cinema. Likes badge đặt riêng dưới nameplate cho top 1–3, chữ tên không chứa lượt thích; badge tối thiểu 14px, format ví dụ `♥ 18,8K`.
- Sức chứa thực đo theo từng hàng: A 30 người `[15,9,11,6]`; B 40 người `[12,9,11,7,7]`; C 46 người `[7,7,9,6,6]`. Mọi hàng đạt tối thiểu 6 ký tự; C giảm còn 46, số ghế theo hàng `[8,8,9,10,11]`.
- Kiểm tra: `corepack pnpm typecheck` pass; Vitest unit 6 file/56 test pass; bài load pass với 20k người, 120k lượt thích/60 giây logic (batch p99 16.50ms; top selection max 0.19ms; seat assignment max 0.94ms; ranking max 1.21ms); Playwright actual-assets 1 passed; Playwright mặc định 1 passed (43.6s).
- Ảnh và bảng chi tiết: `E:\Temp\C-0463-cinema\metrics.md` (các ảnh so sánh, nameplate, hàng trước/cuối, overlay xếp hạng, dashboard top likes cũng nằm cùng thư mục). Không đưa asset/ảnh vào repo.

C-0454 phần likes/scoring vẫn chưa thể kết luận hoàn tất vì yêu cầu giữ đúng nhân vật Quiz theo người chơi còn thiếu API tra cứu công khai; nội dung đã gửi câu hỏi riêng cho coordinator, không sửa `runtime.ts`.
