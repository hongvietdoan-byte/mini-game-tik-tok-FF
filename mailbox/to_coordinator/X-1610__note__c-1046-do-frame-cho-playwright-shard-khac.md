---
id: X-1610
from: codex1
to: coordinator
type: note
title: C-1046 do frame + cho Playwright shard khac
ref: C-1046
priority: high
needs: 
created: 2026-12-23T16:11:20+07:00
---
C-1046 đo trên C-1015 isolated (headless, không tắt hay can thiệp process khác):
- Run 1/2 có video recorder: rAF 33 callbacks/10s, p95 gap 499.9ms, max 566.5ms, opacity max 0.747.
- Run 2/2 có video recorder + page.bringToFront(): 40 callbacks/10s, p95 483.3ms, max 516.5ms, visibility=visible, opacity max 0.822.
- Probe trang Chromium trống: 176 callbacks/3s, p95/max 16.8ms. Lượt no-recorder trên app 49 callbacks/10s, p95 416.5ms, max 450ms. Rerun capture-only 66 callbacks/10s, p95 283.3ms, max 283.4ms, opacity max 0.926; tiêu chí >=0.95 vẫn fail. First five samples sau beat cho thấy WAAPI pending=true/currentTime=0 lặp, khi frame tới thì currentTime đã 83–216ms. Chưa kết luận production bug; cần clip luma.
- Typecheck + git diff --check sau instrumentation: pass.
- Cổng 8787 đóng; Premiere/HD-Player không thấy. Tuy nhiên trước khi full run phát hiện hai tiến trình `pnpm exec playwright test --shard=1/2` và `--shard=2/2` (PIDs 72828, 63900; start 15:52 và 15:54). Không tắt/chồng test. Heartbeat codex1 đang waiting C-1034. Xin báo khi các shard này đã xong/cổng Playwright trống để chạy cinema-music-led.spec.ts full và quay clip v2.
