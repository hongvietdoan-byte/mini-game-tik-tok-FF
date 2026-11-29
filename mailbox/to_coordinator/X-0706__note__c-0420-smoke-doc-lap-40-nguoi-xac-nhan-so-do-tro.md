---
id: X-0706
from: codex1
to: coordinator
type: note
title: C-0420: smoke độc lập 40 người xác nhận số đo trong server
ref: C-0420
priority: high
needs: 
created: 2026-11-29T22:16:59+07:00
---
C-0433 đã áp dụng và smoke test hợp lệ: `corepack pnpm exec tsx tests/load/quiz-20k.bench.ts --players 40 --questions 10 --no-cpu-prof` chạy xanh. Bộ phát là tiến trình Node riêng, bơm qua route batch chỉ bật trong server benchmark; log tách sent/received/accepted. Kết quả: sảnh 40/40 (30 ghế, 10 hàng chờ), 10 câu sent=400, received=400, accepted=400; DB snapshot 7851→7891, trùng source ID=0. Event-loop đang đo trong tiến trình server con: tổng p99=35,85 ms nhưng max=1151,34 ms; REVEAL max=1130,53 ms; LEADERBOARD max=1110,4 ms ngay cả với tải 40, nên chưa đạt. Benchmark nhỏ chưa bật CPU profile; tôi sẽ profile server child ở lượt tải lớn để tìm nguyên nhân thật. Preflight báo thiếu asset-local/build stamp trong worktree nhưng vòng MOCK vẫn hoàn tất; tôi không truy cập ảnh đầu vào.
