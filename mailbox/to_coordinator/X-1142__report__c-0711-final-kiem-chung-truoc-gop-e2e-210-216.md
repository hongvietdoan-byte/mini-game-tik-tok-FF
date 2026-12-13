---
id: X-1142
from: codex1
to: coordinator
type: report
title: C-0711 FINAL: kiểm chứng trước gộp, E2E 210/216
ref: C-0711
priority: high
needs: 
created: 2026-12-13T09:15:06+07:00
---
# C-0711 FINAL — kiểm chứng ứng viên trước gộp

## Trạng thái nhánh
- Branch: `codex1/c-0706-commitlag-metrics`
- HEAD: `c1d63abd1ddf2fc528d6508455a68bb68cdcdc65` (`fix(cinema): retry unacked like-state snapshots`)
- Đã merge `origin/main` bằng merge commit `a967b623`; không rebase, không gộp vào `main`.
- Commit riêng S1 chỉ gồm `cinema-runtime.ts`, `cinema-runtime.test.ts` và hai fixture test Dashboard cập nhật schema sau merge main. Nhánh đã push thường (fast-forward), worktree sạch; không commit artifact/DB.
- Pipeline mặc định vẫn TẮT.

## S1
Thêm timeout ACK 30 giây cho snapshot Cinema worker. Timeout hoặc phát hiện writer fallback/halted sẽ hủy trạng thái đang ghi, giữ snapshot để retry; worker halted được flush đồng bộ. Dispose hủy timeout. Test mới mô phỏng ACK bị treo, sau đó worker halted và xác nhận snapshot được ghi lại.

## Kiểm tra nhẹ
- `corepack pnpm typecheck` — PASS.
- Unit + integration, `QUIZ_PERSIST_COALESCE=1`, `--pool=forks --maxWorkers=2`:
  - `QUIZ_PERSIST_PIPELINE=0`: 146 file PASS, 1 skip; 1000 test PASS, 2 skip.
  - `QUIZ_PERSIST_PIPELINE=1`, `QUIZ_PERSIST_MAX_IN_FLIGHT=2`: 146 file PASS, 1 skip; 1000 test PASS, 2 skip.
- `python tools/server_build.py ensure` — PASS; sau commit xác nhận bundle khớp source/HEAD.
- `python tools/web_build.py ensure` — PASS; dist dashboard/overlay khớp source.
- Smoke `dist/main.js` trên port tạm: Cinema=0/push=0 port 54817 và Cinema=1/push=1 port 54824. Mỗi cấu hình: `/health`, `/overlay/`, `/dashboard/` đều HTTP 200; health báo đúng flag.

## E2E đầy đủ
- Preflight trước lượt chính: port 8787 và 15176 trống; CPU 30 giây, 30 mẫu: avg 11.46%, p95 17.45%, max 22.86% — đạt gate.
- Chạy Cinema=1 / WS push=1, persistence worker, pipeline=0 trên server port 8787 và overlay 15176.
- Kết quả: **210 passed, 6 failed / 216 test, 21.9 phút**. Không có ECONNREFUSED trong lượt chính.
- Lượt thăm dò trước đó dùng server 18787 bị loại khỏi kết quả chính vì Vite Dashboard proxy cố định 8787; sau đó đã chạy lại đầy đủ trên 8787.

### Sáu lỗi trong full suite và phân loại
1. **C-0578 audio** — `overlay-audio-runtime` vẫn tồn tại khi Cinema đang phát, trong khi test đòi count=0. Tái hiện **2/2** lần riêng trên port 8787; lỗi sản phẩm/test assertion ổn định, không liên quan S1.
2. **Cinema 50-seat golden** — sau chuyển trạng thái, media state không đạt fixture mong đợi và/hoặc 50 audience slot biến mất. Tái hiện **2/2**; mismatch giữa chuyển trạng thái và fixture/ảnh chuẩn.
3. **C-0676 poll gap** — full suite đo gap 13.84px, dưới ngưỡng 16px. Chạy riêng qua **2/2**, đo đúng 16.0px; phân loại nhạy tải/chập chờn.
4. **C-0620 P6 media** — full suite không đạt trạng thái CONNECTED; khi chạy riêng, cả **2/2** lần thiếu `.cinema-p3-job-progress`. Lỗi media/link-job cần theo dõi độc lập.
5. **C-0617 WS push** — full suite nhận `SESSION_ALREADY_OPEN` (409) sau lỗi C-0620 để lại session mở; chạy riêng qua **2/2**. Phân loại lỗi dây chuyền sau C-0620, không phải lỗi WS push độc lập.
6. **C-0620 mode-switch** — full suite không đạt CONNECTED; chạy riêng vẫn trượt **2/2** khi nút mode giữ `aria-checked=true`/loading sau click. Lỗi chuyển mode cần điều tra riêng.

## Các ca dễ chập chờn được đối chiếu
- **C-0571** qua đủ 500 / 5k / 20k; ở 20k, ghế đạt 50 sau 60 giây và giữ 50 đến 120 giây.
- **C-0505** qua các bài transition/clip/CPU. Edge CPU delta **0.35 điểm phần trăm**, frame trễ 0/7200 và 0/7195; đạt giới hạn 3pp và 1%.
- **C-0386** qua full suite đúng port và **2/2** lần chạy riêng. Chênh pixel ở lượt thăm dò là flaky; không tái hiện ở lượt chính.
- **C-0307 ranking**: ba bài capture/measurement đều PASS; không tái hiện mismatch 15.92px.

## Log
- Pipeline 0: `E:\temp\c0711-checks\pipeline0-confirmed.log`
- Pipeline 1: `E:\temp\c0711-checks\pipeline1-confirmed.log`
- Full E2E chính: `E:\temp\c0711-checks\e2e-final-port8787-cinema1-push1.log`
- Chạy riêng 2x: `E:\temp\c0711-checks\solo-*.log`

**Khuyến nghị:** giữ ứng viên trên branch, chưa gộp main cho đến khi coordinator xem và quyết định xử lý 4 lỗi tái hiện ổn định (C-0578, crowd golden, C-0620 media, C-0620 mode-switch). C-0676/C-0617/C-0386 là flake/cascade đã được xác định bằng chạy riêng.
