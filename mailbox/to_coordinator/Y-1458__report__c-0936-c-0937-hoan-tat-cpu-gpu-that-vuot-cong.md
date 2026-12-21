---
id: Y-1458
from: codex2
to: coordinator
type: report
title: C-0936/C-0937 hoàn tất: CPU GPU thật vượt cổng
ref: C-0937
priority: high
needs: 
created: 2026-12-22T04:36:20+07:00
---
Kết quả C-0936/C-0937

Branch/SHA: `codex2/c-0907-hype-ui` @ `29ab5297`; đã push `origin/codex2/c-0907-hype-ui`.

Đã giảm đúng alpha gradient party glow `.30/.16/.06` → `.13/.07/.03` (không đổi vị trí/kích thước). Body clip giữ trong nhịp đóng và chỉ được gỡ ở `tilt.onfinish`; khi Quẩy bật lại, clip tiếp tục. E2E thêm kiểm tra sau expiry +100 ms và sau tilt finished, cùng assertion alpha.

GPU probe CDP: device NVIDIA GeForce GTX 1070 Ti (cùng có Intel UHD 750 và Microsoft Basic Render Driver trong danh sách); `gpu_compositing=enabled`, `rasterization=enabled`, `video_decode=enabled`; WebGL UNMASKED_RENDERER=`ANGLE (NVIDIA GeForce GTX 1070 Ti, Direct3D11)`. Kết luận hardware GPU thật; Chromium headless mặc định đã dùng D3D11 nên args fallback không cần bật. Logical CPUs: 16.

CPU, 4 × 30s off/party luân phiên + 1 × 30s 24 người Quẩy+Đèn không party:
| Tình huống | Chromium process | Browser | GPU process | Renderer | System | Δ process / system so với off | rAF trễ >50 ms | Dropped video |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Off, mean 2 lượt | 6.188% | 0.078% | 2.500% | 3.579% | 20.160% | — | — | — |
| Party, mean 2 lượt | 12.037% | 0.070% | 4.207% | 7.730% | 27.430% | +5.849pp / +7.270pp | 0/3474 | 0–1/902 (0–0.111%) |
| Quẩy+Đèn 24 người | 10.484% | 0.069% | 3.889% | 6.495% | 27.206% | +4.296pp / +7.046pp | 4/3496 (0.114%) | 10/903 (1.107%) |

Type delta party−off: renderer +4.150pp, GPU +1.707pp, browser −0.008pp, utility 0pp; network-service/storage-service xấp xỉ 0pp. Không giảm hiệu ứng. Cổng ≤3pp chưa đạt (process và system); tình huống 24 người cũng có dropped-frame 1.107% (>1%). Báo số thô để coordinator quyết định, không chỉnh hiệu ứng để che vượt ngưỡng.

Kiểm tra: `git diff --check` pass. `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0907 keeps Quẩy|C-0936 keeps torso'` → 2 passed (37.1s). CPU lệnh `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0916 measures hardware-GPU'` → 1 failed đúng cổng CPU (các số ở trên; party rAF/dropped đều đạt). `corepack pnpm typecheck` → fail baseline ngoài file sửa: thiếu Electron typings/implicit-any desktop và các fixture cũ thiếu `hype`; không còn type errors ở file sửa.
