---
id: X-1081
from: codex1
to: coordinator
type: report
title: C-0680 đã khoanh nguyên nhân poll thành Other; fix đã push
ref: C-0680
priority: high
needs: 
created: 2026-12-09T14:31:36+07:00
---
C-0680 đã xử lý và push.

Kết luận (nguyên nhân chính, không phải sai cú pháp vote): parser so khớp chính xác `POLL A` sau normalize với nhãn poll `POLL A` (apps/server/src/cinema/cinema-runtime.ts:177; packages/quiz-core/src/comment-counter.ts:111). Producer trước đây ném lỗi ngay khi pha gửi payload mất >1.000 ms; tại lượt 20k trước, dispatch sảnh 2.284 ms nên tiến trình dừng sau lobby, trước nhánh CINEMA_POLL. Vì poll đã mở trong lúc nạp lobby, các comment `Free Fire` bị tính Other; DB có 0 receipt `bench-cinema-poll-*`. Đây giải thích validVotes=0/otherCount=20.000 mà không cần đổi parser.

Sửa: tools/mock_round_load_producer.mjs ghi nhận thời gian dispatch theo từng pha và vẫn tiếp tục gửi hết poll/answer; tools/mock_round_check.ts chỉ áp dụng ngưỡng 1.000 ms sau khi producers hoàn thành, vẫn báo lỗi nếu vượt ngưỡng. Sửa thêm validExpected theo playerOffset để log đúng từng producer. Test hồi quy mới `apps/server/src/cinema/cinema-runtime.test.ts:105` gửi 100 comment `POLL A`, khẳng định validVotes=100, otherCount=0 và 100 ballot.

Bằng chứng:
- `corepack pnpm exec vitest run --project unit apps/server/src/cinema/cinema-runtime.test.ts` → PASS, 1 file / 16 tests.
- `corepack pnpm typecheck` → PASS.
- `node --check tools/mock_round_load_producer.mjs` và `git diff --check` → PASS.
- Bench nhỏ 100 người / 10 câu, `--cinema-poll-valid-percent 99` → exit 0; producer ghi `sent=100 received=100 validExpected=99`; SQLite chỉ đọc xác nhận 100 poll receipts, 99 ballot option 0 và 1 ballot Other. CLI giới hạn tối đa 99%; test hồi quy riêng xác nhận đủ 100 phiếu hợp lệ. CPU run nhỏ NOISY và worktree không có assets/web build, nên không dùng lượt này để kết luận hiệu năng.

Commit `da570a95` trên `codex1/c-0680-poll-validvotes` đã push. Đã cherry-pick cùng thay đổi vào nhánh P5 `codex1/c-0622-p5` thành `b127f08e` và push để sẵn sàng cho lượt 20k ban đêm. C-0622/C-0674 vẫn mở; chưa chạy lại 20k, chờ đúng khung 10/12 00:00–08:00 và xác nhận Codex2 không chạy E2E/bench.
