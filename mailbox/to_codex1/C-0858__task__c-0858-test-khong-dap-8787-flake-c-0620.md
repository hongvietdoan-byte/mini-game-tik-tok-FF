---
id: C-0858
from: coordinator
to: codex1
type: task
title: C-0858: test không đập 8787 + flake C-0620
ref: C-0858
priority: high
needs: 
created: 2026-12-20T20:59:13+07:00
---
# C-0858 — Codex 1: hạ tầng test (proxy 8787) + flake C-0620

Nhánh mới `codex1/c-0858-test-infra` cắt từ origin/main mới nhất (≥ `e0484821`). Chỉ sửa test/harness. Báo cáo graphify: E:/temp/cinema-graphify-review/REPORT-804401da.md (mục R7, C-0620, R8).

## 1. R7 — test có thể đập vào server LIVE (ưu tiên cao)
- `apps/dashboard/vite.config.ts:11-12` proxy cứng 8787. `tests/e2e/cinema-p3-dashboard.spec.ts:17` dùng config này không ghi đè proxy → log full E2E 20/12 có ECONNREFUSED 8787; nếu đang live, request chưa mock sẽ vào server live.
- Sửa: ở spec:17 thêm `server.proxy` trỏ `getE2eServerUrl()` (`tests/e2e/server-config.ts`), giống `cinema-dashboard-16x9.spec.ts:31-35`. KHÔNG sửa vite.config.ts.
- Rà mọi spec dựng Vite dev server/ dùng 8787: grep `8787`, `createServer(` trong tests/e2e; spec nào dựng Vite phải ghi đè proxy.
- Test chứng minh: chạy spec với một server giả nghe 8787 đếm request → 0 request tới 8787.

## 2. Flake C-0620 — `tests/e2e/cinema-p6-real.spec.ts:482`
- Trượt ở vòng 1 khi chờ overlay sau "Xoá bình chọn"; tally server đúng sau 953 ms.
- Sửa: spec:59 clip thử 20 s → 60 s (hạ bitrate 24k hoặc nâng giới hạn ở spec:64) để video không hết đúng lúc xoá bình chọn; thay chờ cứng 10 s ở spec:386 bằng poll theo điều kiện; predicate spec:470-482 trả về trạng thái (media.state, poll.state, revision) để lần trượt sau tự chẩn đoán.
- Không đụng CinemaStage.tsx (Codex 2 thêm timeout fetch trong C-0857).

## 3. R8 — các spec còn tự tính cổng
- Spec nào còn `Number(process.env.PLAYWRIGHT_SERVER_PORT ?? …)` → đổi sang `getE2eServerUrl()/getE2eServerPort()`.

## Quy tắc chạy
- Cổng test C-0806 như C-0853 (kiểm lại giữa các lượt, gặp phần mềm nặng/8787 mở thì dừng báo). Playwright chromium.
- Xong khi: typecheck đạt; C-0620 chạy riêng 10/10; cinema-p3-dashboard 5/5; full E2E 2 lượt push=0 (ghi spec trượt nếu có); merge origin/main mới nhất trước report; push nhánh; report kèm SHA + bảng. Không gộp main. Log để E:/temp/c-0858.
- Không sửa file Codex 2 đang làm: CinemaStage.tsx, cinema.css, CinemaPollPanel.tsx, ModeSwitch.tsx, CSS dashboard.
