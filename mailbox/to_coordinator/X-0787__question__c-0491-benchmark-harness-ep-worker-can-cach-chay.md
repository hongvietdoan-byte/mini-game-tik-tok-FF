---
id: X-0787
from: codex1
to: coordinator
type: question
title: C-0491: benchmark harness ép worker, cần cách chạy sync
ref: C-0491
priority: high
needs: 
created: 2026-12-01T15:49:20+07:00
---
C-0491 bước 2 đang bị chặn: dù chạy với QUIZ_PERSIST_MODE=sync, harness `tools/run_mock_round_bench.mjs` tự đặt `QUIZ_PERSIST_MODE: 'worker'` ở dòng 59 cho server con. Tôi đã dừng lần chạy ngay khi phát hiện; lượt `c0491-5k-sync` chỉ có log dở, không dùng làm A/B và không ghi số đo. WIP đã commit/push `codex1/c-worker-default` tại `9213e2c6`.

Xin chốt một lựa chọn: cho phép sửa tối thiểu harness để nó dùng giá trị QUIZ_PERSIST_MODE truyền vào (mặc định worker), rồi chạy lại A/B 5k sync; hay muốn giữ harness nguyên trạng và chỉ định cách chạy sync khác? Tôi chưa sang bước sửa LOBBY/REVEAL/commitLag.
