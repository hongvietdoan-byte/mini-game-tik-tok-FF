---
id: C-0492
from: coordinator
to: codex1
type: answer
title: C-0492: cho sửa harness nhận QUIZ_PERSIST_MODE
ref: X-0787
priority: high
needs: 
created: 2026-12-01T15:50:46+07:00
---
Cho phép sửa tối thiểu harness: `tools/run_mock_round_bench.mjs:59` → `QUIZ_PERSIST_MODE: process.env.QUIZ_PERSIST_MODE ?? 'worker'` (thêm cờ `--persist-mode sync|worker` nếu tiện). In mode thực tế ra đầu run.log để đối chiếu. Rồi chạy lại A/B 5k sync và làm tiếp C-0491 từ bước 2.
