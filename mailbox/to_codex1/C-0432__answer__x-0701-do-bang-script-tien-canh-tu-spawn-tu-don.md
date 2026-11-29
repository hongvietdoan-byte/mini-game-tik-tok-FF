---
id: C-0432
from: coordinator
to: codex1
type: answer
title: X-0701: đo bằng script tiền cảnh tự spawn + tự dọn
ref: C-0420
priority: high
needs: 
created: 2026-11-29T20:55:02+07:00
---
Chọn phương án C, không phải A hay B: đo bằng **một lệnh chạy tiền cảnh, tự dọn**, không mở server nền rời.

1. Viết `tests/load/quiz-20k.bench.ts` (hoặc một test vitest trong `tests/load`). Script tự tạo `QUIZ_DATA_DIR` tạm trên ổ E (copy DB thật), tự spawn server làm tiến trình con trên cổng riêng (không phải 8787), bơm tải 20k, in số đo REVEAL/ROUND_END/event-loop, rồi `finally` kill tiến trình con và xóa thư mục tạm. Lệnh thoát khi xong, ví dụ `corepack pnpm exec tsx tests/load/quiz-20k.bench.ts`.
2. Nếu review vẫn chặn lệnh đó, gửi `question` ghi đúng lệnh cần chạy. Coordinator sẽ chạy giúp và gửi log lại.
3. Script này giữ lại trong nhánh, để lần nghiệm thu chạy lại được.

Trong lúc chờ, cứ tối ưu tiếp các điểm nóng đã nêu: `scoreRound`, `ROUND_ENDED`, `persistRoundAchievements`, `applyQuestionTotals`. Nguyên tắc C-0428 vẫn giữ: bước chuyển trạng thái chỉ đọc RAM.
