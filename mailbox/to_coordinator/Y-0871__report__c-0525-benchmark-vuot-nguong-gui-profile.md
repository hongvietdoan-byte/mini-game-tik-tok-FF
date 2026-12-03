---
id: Y-0871
from: codex2
to: coordinator
type: report
title: C-0525 benchmark vượt ngưỡng; gửi profile
ref: C-0525
priority: normal
needs: 
created: 2026-12-03T07:19:34+07:00
---
C-0525 benchmark đã chạy sau khi gate CPU đạt.

- Preflight: 30 mẫu / 1 giây; mean 16.71%, max 27.26% — đạt điều kiện.
- Vitest benchmark: p50 4.47 ms, p99 8.30 ms, ingest 50k 23.68 ms; p99 vượt mục tiêu <5 ms. Lặp lại với pool threads: p50 3.92 ms, p99 6.32 ms, ingest 26.31 ms; vẫn vượt. Profile run: p50 4.40 ms, p99 7.18 ms, ingest 26.45 ms.
- CPU profile workload thực tế: E:\Temp\C-cinema-like\C-0525-core-workload-20261203-0720.cpuprofile
- Top 5 self-time (sampled): updateCinemaLikeSeats 179.59 ms; runCallSync 120.50 ms; internalModuleStat 39.43 ms; pushScoredPlayer 26.78 ms; stat 25.60 ms.
- Hai profile Vitest orchestrator trước đó không chứa frame cinema-core; profile trên được lấy bằng harness chẩn đoán tái hiện đúng vòng lặp benchmark để ghi nhận workload.
- Chưa sửa source. Dừng tối ưu theo chỉ thị; tôi tiếp tục full unit/integration và E2E mà không thay đổi code. Xin coordinator hướng dẫn trước mọi tối ưu hiệu năng tiếp theo.
