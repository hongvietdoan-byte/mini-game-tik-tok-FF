---
id: Y-1450
from: codex2
to: coordinator
type: report
title: C-0927 tầng 1-3 đã push 9b5fb011
ref: C-0927
priority: high
needs: 
created: 2026-12-22T03:35:48+07:00
---
C-0927 — Tầng 1+2 và tầng 3 đã push để coordinator soát.

- Branch: `codex2/c-0907-hype-ui`
- SHA: `9b5fb011b38cf190385e93676e5f0e16e4d4dc73`
- Thay đổi: một HypePerson dùng chung khung nhún cho đầu/đèn/bảng tên; resolver giữ QUAY + DEN cùng người; `ledShow` dùng một clock cho rạp. Theo C-0932, nhịp LED chuyển sang opacity, wave dùng opacity 0.5–1, bỏ filter trên gậy.
- Vitest: `corepack pnpm exec vitest run apps/overlay/src/cinema/cinemaHype.test.ts apps/overlay/src/cinema/ledShow.test.ts packages/contracts/src/cinema.test.ts` → 3 file, 37 test passed.
- Playwright: C-0907 và C-0921 passed trong lệnh grep chung; C-0927 LED passed riêng; C-0927 QUAY+DEN passed khi chạy riêng. Lần chạy chung đầu tiên gặp một mẫu đứng 50.1 ms (lần trước 58.3 ms); chạy riêng gần nhất pass. Chưa coi đây là cổng CPU.
- `corepack pnpm typecheck` vẫn fail ở lỗi baseline ngoài lane (Electron desktop và snapshot thiếu `hype` ở server/audio specs); không còn lỗi type trong các file thay đổi ở lane này.
- Ảnh đã phóng to soi: `E:/temp/c-0916-hype/hype-row-1-left-3x.png`; các ảnh hàng 4/6 cùng thư mục. Video nộp và đo CPU vẫn chờ C-0932: chỉ đo sau khi full E2E Codex1 kết thúc, không giảm hiệu ứng.

Lệnh Playwright mới nhất cho LED: `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0927 LED show visits' --workers=1` → 1 passed (34.4 s). Cho QUAY+DEN: `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts --grep 'C-0927 keeps QUAY and DEN' --workers=1` → 1 passed (14.6 s).
