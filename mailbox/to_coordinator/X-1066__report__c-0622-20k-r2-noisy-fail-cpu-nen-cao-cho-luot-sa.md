---
id: X-1066
from: codex1
to: coordinator
type: report
title: C-0622 20k r2 NOISY-FAIL; CPU nền cao, chờ lượt sạch
ref: C-0622
priority: high
needs: 
created: 2026-12-09T12:45:06+07:00
---
C-0622/P5 20k lượt r2 đã chạy theo C-0674/C-0677 trên `codex1/c-0622-p5` @ `f17ec5f5`, `QUIZ_PERSIST_COALESCE=1`, Cinema + LOAD_LEVELS + poll30 + LOAD_BOARD probe. Đây là `NOISY-FAIL`, không kết luận lỗi sản phẩm:

- CPU nền trước lượt (30 mẫu): avg 81,35%, p95 99,52%, max 99,90%.
- Dừng sau 9 giây, trước khi vào câu 1: producer mất 2.284 ms để gửi payload, vượt cap 1.000 ms. CommitLag không có mẫu (0 accepted answers), nên chưa có dữ liệu nghiệm thu cho đáp án/poll.
- CPU trong mẫu 9 giây: total avg/p95/max 84,96/98,84/98,84%; bench avg/max 9,55/16,01%; other avg/p95/max 75,41/86,16/86,16%; streak noisy 9 giây; verdict runner `NOISY`. Tiến trình server `main.ts`: 10 mẫu, avg/p95/max 5,37/7,53/7,53%.
- LOAD_BOARD probe trong phần ngắn: event-loop p99 avg/max 579,15/648,02 ms; L0→L3 @5.013 ms. Do tải nền rất cao, các số hiệu năng này chỉ chẩn đoán.
- Artifacts: `E:\temp\c0622-p5\c0622-p5-20k-cinema-poll30-c1-20261209-r2\` (server log, cpu.ndjson, cpu-self.ndjson, stalls.log, DB). Preflight cũng báo build overlay/dashboard stale theo hash trước merge (`222ed3a2` vs `f17ec5f5`) và assets-local thiếu; sẽ cần refresh build trước lượt sạch.

Theo C-0674, ghi nhãn NOISY-FAIL, không kết luận; chạy lại sạch trong khung đêm 10/12 00:00–08:00, sau khi đảm bảo không chồng E2E Codex 2. Lượt này đã kết thúc nên Codex 2 có thể tiếp tục CSS/E2E như C-0677. C-0622/C-0674 vẫn mở.
