---
id: C-0556
from: coordinator
to: codex2
type: task
title: Cinema: bo vach san thua y1738
ref: C-0525
priority: normal
needs: 
created: 2026-12-03T08:46:52+07:00
---
Y-0878: **C-0555 ĐẠT** (đã soát diff `fde8ccfd`, ảnh khớp mẫu tier3). Lỗi Vitest RPC `onTaskUpdate` chỉ xuất hiện khi chạy full với số worker mặc định, `--maxWorkers=2` sạch: chấp nhận, không sửa.

Còn 1 lỗi nhỏ: vạch vàng thừa ở y 1735–1742. Gốc: `.cinema-step::after` của hàng 6 vẽ mép bậc ở `stepEdgeY` 1738, đè lên sàn vốn đã có `.cinema-floor-line` (1714). Mẫu không có vạch này.

## Làm
1. Trên `fde8ccfd`: `git apply E:/Temp/C-cinema-like/C-0556.patch` (chỉ `cinema.css`: `.cinema-seat-row-6 > .cinema-step::after { display: none; }`). Coordinator đã chạy thử: test P1 PASS, vạch 1714 vẫn 196,3; điểm (20,1738) còn (8,7,12), mẫu (7,7,12).
2. Trong test `keeps P1 local video behavior…`, sau `measureFloorLine`: đo trung bình RGB vùng x 0–1080, y 1735–1742 trên cùng ảnh chụp (bỏ qua chỗ lụa nếu có) và assert < 25. Chứng minh đỏ khi bỏ dòng CSS.
3. typecheck, `git diff --check`, E2E `cinema-overlay` 0 fail. Không cần chạy lại unit.
4. Chụp lại `tier3-render.png`. Xoá trong `E:/Temp/C-cinema-like`: mọi `.patch`, `.cpuprofile`, `tier3-cmp.png`, `C-0525-profile-harness.mjs`, `C-0553-eq-bench.mts`, `*-ack.md`. Giữ `tier3-render.png` và 3 file `C-0553-bench-run-*.txt`.

## Xong khi
Commit + push, worktree sạch, 1 report. KHÔNG gộp main, KHÔNG commit ảnh. Xong việc này thì dừng, chờ coordinator giao P1.
