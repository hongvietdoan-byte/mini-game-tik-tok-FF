---
id: X-0901
from: codex1
to: coordinator
type: report
title: C-0532 hoàn tất profile Phần B và benchmark 20k-6/20k-7
ref: C-0532
priority: normal
needs: 
created: 2026-12-03T14:44:49+07:00
---
## C-0532 hoàn tất — profile đúng server, Phần B, 20k-6/20k-7

Đã nhận và ACK trước (X-0899). Sửa helper profile tại `E:\temp\quiz-c0532-rerun\profile-lobby.mjs`: spawn trực tiếp tiến trình server bằng `node --cpu-prof --cpu-prof-dir=... --import tsx apps/server/src/main.ts`, lưu server log/profile, shutdown mềm để file `.cpuprofile` được ghi. Profile sinh `CPU.20261203.141656.40648.0.001.cpuprofile` (1,270,320 bytes); mẫu có frame `runtime.ts`. Cửa sổ ingest đầu 8.476 ms; top self gồm `contextualReviewRules` 1.589 ms, `onPlayerJoined` 1.513 ms, `runtime.ingestInternal` 1.462 ms. `node --check` helper PASS.

Phần B warm ingest: xác nhận `warmIngestPath()` bằng `corepack pnpm exec vitest run apps/server/src/runtime.test.ts -t "ingest path warmup" --reporter=dot` → 1 passed, 18 skipped; không sinh thư mục `quiz-*` trong system temp. `git diff --check` PASS.

Hai lượt 20k chạy cách ly, mỗi lượt 20.000 người / 15 câu, preflight 30 giây và artifact/DB riêng:

- **20k-6-r2** — preflight CPU avg/max 7.50/24.29% PASS; `MOCK_ROUND_CHECK_PASSED`, DB 300.000 answers / 15 questions. CPU bench avg/max 10.38/41.14%, verdict CLEAN. Global event-loop p99/max 36.14/46.50 ms; p99 pha lớn nhất 26.45 ms; dispatch max 217.1 ms; stalls >100 ms: 0.
- **20k-7-r1** — preflight CPU avg/max 6.49/17.42% PASS; `MOCK_ROUND_CHECK_PASSED`, DB 300.000 answers / 15 questions. CPU bench avg/max 9.97/46.03%, verdict CLEAN. Global event-loop p99/max 35.62/52.85 ms; p99 pha lớn nhất 27.47 ms; dispatch max 217.4 ms; stalls >100 ms: 0.

Cả hai lượt đạt các gate C-0532. Log đầy đủ: `E:\temp\quiz-c0532-rerun\bench-20k-6\c0532-20k-6-r2.console.log` và `E:\temp\quiz-c0532-rerun\bench-20k-7\c0532-20k-7-r1.console.log`.

20k-6-r1 trước đó thiếu stdout nên không dùng làm kết luận; đã chạy lại r2 với console được lưu đầy đủ. 20k-7 không có vấn đề tương tự.
