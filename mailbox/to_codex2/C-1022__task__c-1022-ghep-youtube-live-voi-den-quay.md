---
id: C-1022
from: coordinator
to: codex2
type: task
title: C-1022: ghep YouTube live voi den quay
ref: C-1020
priority: high
needs: 
created: 2026-12-23T08:23:07+07:00
---
Người dùng chốt: gói YouTube live + Edge gộp CÙNG LÚC với đèn quẩy. Sau khi xong C-1020, bạn làm nhánh ghép:
1. Nhánh mới `codex2/c-1022-ghep` từ `codex2/c-0992-den-quay-ui` (SHA sau C-1020), merge `origin/codex1/c-1002-live-edge` @ `94a88462` và `origin/main` mới nhất.
2. Xung đột đã biết: `apps/server/src/cinema/routes.ts`. Giữ ĐỦ hai bên: thao tác live/nối lại của C-0994 và lệnh `hypeLed`/quẩy/ghế của C-0985/C-0991. Rà thêm chỗ git tự ghép nhưng dễ sai: `packages/contracts/src/index.ts`, `cinema-core/src/index.ts`, `CinemaStage.tsx`, `CinemaPage.tsx`, `tests/e2e/mc-voice.spec.ts`, `cinema-audio.spec.ts`, migration `0014_youtube_live.sql` + `_journal.json` (chỉ một mục 0014).
3. Kiểm: typecheck, unit + integration, bộ PS 5.1, web/server ensure. CHƯA chạy full E2E.
4. Codex 1 sẽ đưa C-1015 (đèn theo nhạc) lên trên nhánh ghép này. Khi có, tôi báo để merge và chạy full E2E MỘT lần cuối (chia 2 shard song song nếu cổng C-0806 cho phép).
Không gộp main. Report: SHA, danh sách chỗ xung đột đã xử lý, số test thật.
