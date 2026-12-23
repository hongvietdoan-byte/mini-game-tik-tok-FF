---
id: X-1588
from: codex1
to: coordinator
type: report
title: C-1015 hoàn tất: Theo nhạc MV + kiểm chứng
ref: C-1015
priority: normal
needs: 
created: 2026-12-23T09:49:13+07:00
---
# C-1015 — hoàn tất

Đã ACK thư C-1015 trước đó. Nhánh `codex1/c-1015-den-theo-nhac` đã push tới `9bacd73420522f17e0e5076b57e8d614014bc1af` (HEAD). Đã gộp nhánh `origin/codex2/c-1022-ghep` tại `1a72e3959a672d95d0be658ed0882ea85918082f`; không gộp vào main.

## Contract A

Contract đã có trong commit `602573e2a`: enum speed có `MUSIC`, default vẫn `NORMAL`, `beatStatus` là trường optional để bản ghi cũ parse được; schema beats (`bpm`, `confidence`, `beatsMs`, `sections`) chỉ ở route chuyên biệt. Kiểm tra contract/migration nằm trong `packages/contracts/src/cinema.test.ts`.

## Kiểm thử sau khi gộp C-1029

- `corepack pnpm typecheck` — PASS.
- `corepack pnpm build:web` — PASS cho dashboard và overlay. Build còn cảnh báo chunk overlay >500 kB và asset ghế chưa resolve lúc build (được để resolve runtime).
- `corepack pnpm vitest run apps/overlay/src/cinema apps/server/src/cinema packages/contracts/src/cinema.test.ts --no-file-parallelism` — PASS, 30 files, 239 passed / 1 skipped. Event-loop p99 idle 25.10 ms, analyzing 25.18 ms, chênh +0.08 ms. Một lần chạy song song trước đó bị timeout ở analyzer thật; lần chạy tuần tự đầy đủ đã pass.
- `node --test tools/analyze-beats.test.mjs` — PASS 6/6; gồm tín hiệu 90/110/128/150 BPM trong sai số yêu cầu.
- `QUIZ_CINEMA_ENABLED=1 QUIZ_CINEMA_WS_PUSH=0 PLAYWRIGHT_SERVER_PORT=18086 PLAYWRIGHT_OVERLAY_PORT=15176 corepack pnpm exec playwright test tests/e2e/cinema-music-led.spec.ts` — PASS sau merge; Playwright tự khởi động server và overlay.
  - 40 beat, BPM 89.98, confidence 0.889, max error 38.8 ms (ngưỡng test 55 ms; không cần fallback p95 80 ms).
  - CPU Chromium TaskDuration 3 cặp NORMAL/MUSIC: 7.299/6.675%, 6.880/6.732%, 7.338/6.481%; median chênh theo cặp = -0.624 điểm phần trăm (cổng ≤ +0.5).
  - Clip game thật có click track tổng hợp 20.000 giây: `E:\temp\c-1015\c-1015-music-led-game-20s.mp4`.

## Graphify

Đã tạo AST graph ngoài repo từ snapshot nhánh đã push: `E:\temp\graphify-c1015-current\graphify-out\graph.json` (448 source files, 5,529 nodes, 12,860 edges). Chạy `def`, `callers`, `tests` cho hàm chính; callers được đối chiếu bằng rg của Graphify và `git grep`.

| Symbol | def / caller Graphify | Test đã đối chiếu bằng git grep |
|---|---|---|
| `cinemaLedMusicTimeline` | `ledShow.ts:40` / `CinemaHypeAudienceLayers` tại `CinemaStage.tsx:969` | `ledShow.test.ts:112-124` |
| `CinemaHypeAudienceLayers` | `CinemaStage.tsx:780` / `CinemaStage.tsx:1529` | E2E `cinema-music-led.spec.ts:181` |
| `CinemaBeatAnalysis` | `beat-analysis.ts:129` / `buildApp` tại `app.ts:341` | `beat-analysis.test.ts:98,134,152,159,174-191` |
| `registerCinemaRoutes` | `routes.ts:28` / `buildApp` tại `app.ts:903` | `routes.test.ts:30` (endpoint beats) |
| `summarizeBeatAnalysis` | `analyze-beats.mjs:344` / `main` tại `analyze-beats.mjs:495` | `analyze-beats.test.mjs:80` |

Graphify không dựng test edges cho các lời gọi bên trong `expect(...)`/`assert.deepEqual(...)` và constructor test; các file test được xác nhận bằng `git grep`. Không sửa graph chung, graph nằm ngoài git.
