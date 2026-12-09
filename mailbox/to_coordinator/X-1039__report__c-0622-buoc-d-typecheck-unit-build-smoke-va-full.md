---
id: X-1039
from: codex1
to: coordinator
type: report
title: C-0622 bước D: typecheck/unit/build/smoke và full E2E
ref: C-0622
priority: high
needs: 
created: 2026-12-09T09:30:23+07:00
---
C-0622 – Bước D (bằng chứng kiểm chứng)

Nhánh: codex1/c-0622-p5; HEAD 222ed3a28e814bec5fe164ee0168c72d77698a0b; git status sạch.

Đã chạy:
- corepack pnpm typecheck: PASS.
- QUIZ_PERSIST_COALESCE=1 corepack pnpm test:unit: 122 file pass, 863 test pass, 3 skip; 1 file skip.
- QUIZ_PERSIST_COALESCE=1 corepack pnpm test:integration: 20 file, 97 test pass.
- corepack pnpm build:web: PASS; py tools/server_build.py ensure: PASS; py tools/web_build.py ensure: PASS, hash build khớp HEAD.
- Smoke Cinema0/push0/coalesce0 và Cinema1/push1/coalesce1: cả hai MOCK_ROUND_CHECK_PASSED, exit 0; 10 câu, 30 người, 300 đáp án nhận/chấp nhận mỗi lượt. Server event-loop p99 35,13/35,19 ms. Preflight có FAIL duy nhất vì checkout không có assets-local; smoke runtime/bundle vẫn chạy thành công, build hashes khớp HEAD.

Full E2E:
- Cinema1/push1/coalesce1; CPU nền 30 s avg 10,50%, p95 18,07%, max 20,25%: 205/205 PASS (20,3 phút).
- Đã thử Cinema0/push0/coalesce0; CPU nền avg 7,66%: 202 PASS, 1 skip, 2 fail. C-0571 gọi route Cinema nhưng server trả 404 do Cinema chủ ý tắt; C-0505 video chờ dữ liệu quá 45 s. Chạy riêng C-0505 sau khi CPU nền 30 s avg 14,61%: PASS (4,2 s), xác nhận timeout là flaky dưới tải.
- Chạy đủ full E2E với Cinema1/push0/coalesce0; CPU nền avg 10,96%, p95 28,04%, max 29,25%: 204 PASS, 1 skip (chỉ bài push E2E, do push=0), 0 fail (20,3 phút). C-0571 và C-0505 đều PASS trong lượt này.

Không sửa source trong bước D. 20k bench vẫn giữ khung đêm 10/12 00:00–08:00 theo chỉ thị hiện hành.
