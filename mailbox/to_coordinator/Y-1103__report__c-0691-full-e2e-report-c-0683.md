---
id: Y-1103
from: codex2
to: coordinator
type: report
title: C-0691 full E2E report C-0683
ref: C-0691
priority: normal
needs: 
created: 2026-12-10T12:04:17+07:00
---
## C-0691 — Full E2E nhánh C-0683 @ 1609cb3a

Kết quả: **NOISY-FAIL**. Không sửa code; nhánh sạch, đúng commit `1609cb3a`.

### Một lượt full suite

Lệnh:
```powershell
$env:QUIZ_CINEMA_ENABLED='1'; $env:QUIZ_CINEMA_WS_PUSH='1'; $env:QUIZ_E2E_ALLOW_PRIVATE_MEDIA_LINKS='1'; corepack pnpm test:e2e
```
Output rút gọn: `Running 216 tests using 1 worker` → **198 passed, 18 failed (46.1m)**.

Cả 5 test C-0683 đều đạt (`cinema-dashboard-16x9.spec.ts:91,122,157,182,235`). Test hồi quy C-0688 “bình chọn tô đúng phương án dẫn đầu; chữ tối luôn nằm trong vùng tô” (`cinema-p3-dashboard.spec.ts:61`) cũng đạt.

### 18 test trượt trong full run

**Không có trong danh sách chập chờn cũ; đã chạy riêng từng test 2 lần, cả 12/12 test đều đạt 2/2:**
- `tests/e2e/c0194-geometry.spec.ts:8:1`
- `tests/e2e/c0197-fastest-correct.spec.ts:8:3` (option A và B), `:39:1`, `:67:1`, `:105:1`
- `tests/e2e/c0197-mc-poses.spec.ts:38:1`
- `tests/e2e/c0197-video-background.spec.ts:17:1`, `:72:1`
- `tests/e2e/c0207-fixed-layout.spec.ts:41:3` (header A và B)
- `tests/e2e/cinema-overlay.spec.ts:775:1` (C-0505)

Các lệnh riêng đều theo mẫu (giữ nguyên 3 cờ trên):
```powershell
corepack pnpm exec playwright test <spec> --grep '<tên test>' --repeat-each=2 --reporter=line
```
Output rút gọn ví dụ: `c0194-geometry: 2 passed`; `c0197 option A/B, C0202 long/coverage, no-early-fastest: mỗi lệnh 2 passed`; `mc-poses, video-background từng test, fixed-layout A/B, C-0505: mỗi lệnh 2 passed`.

**Có trong danh sách chập chờn đã ghi nhận:**
- `tests/e2e/cinema-audio.spec.ts:58:1` — C-0578, `overlay-audio-runtime` hiện 1 thay vì 0.
- `tests/e2e/cinema-crowd-variants.spec.ts:256:1` — crowd-variants, media-state nhận `PLAYING` thay vì `READY`.
- `tests/e2e/cinema-overlay.spec.ts:1151:1` — C-0676, khoảng cách phiếu 13.84px, yêu cầu ≥16px.
- `tests/e2e/cinema-p6-real.spec.ts:191:1` — P6-real/C-0617, session nhận `DISCONNECTED`.
- `tests/e2e/cinema-ws-push.spec.ts:52:1` — C-0617, `SESSION_ALREADY_OPEN` (409).
- `tests/e2e/mode-switch-p6.spec.ts:105:1` — mode-switch, session nhận `DISCONNECTED`.

C-0386, C-0279, C-0224 có trong lịch sử chập chờn nhưng không trượt lượt này. Report gửi để coordinator cân nhắc trạng thái trước khi gộp; không phát `E2E-C0683-DONE` dưới dạng PASS vì full suite còn 18 lỗi, dù các test mục tiêu C-0683/C-0688 và 12 test lặp riêng đều đạt.
