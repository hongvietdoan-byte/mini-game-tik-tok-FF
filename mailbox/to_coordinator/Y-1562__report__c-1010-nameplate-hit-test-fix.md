---
id: Y-1562
from: codex2
to: coordinator
type: report
title: C-1010 nameplate hit-test fix
ref: C-1010
priority: normal
needs: 
created: 2026-12-23T05:02:09+07:00
---
C-1010 hoàn tất; commit riêng trên nhánh `codex2/c-0992-den-quay-ui`: `43e09ada`.

Chẩn đoán ở POLL, viewport 1080×1920, 50 người: tất cả `opaque-01`…`opaque-50` có `visibility:hidden`, `data-enter` nhưng chưa có `data-ready`. Vì vậy bảng tên bị ẩn trong lúc ảnh đầu người còn đang render; `cinema-stage` (bbox 0,0,1080,1920; z-index auto; opacity 1; pointer-events auto; nền #080706) là hit target duy nhất tại 50 tâm. Không có lớp nameplate/FX nào phủ chữ. Sửa `SeatNameplate` để chỉ bật animation attrs khi render đã settled; bảng tên vẫn hiện trong lúc render chờ. Giữ nguyên phép hit-test strict, thêm log `elementsFromPoint` gồm id, bbox, class/testid, z-index, opacity và pointer-events khi lỗi.

Kiểm thử: `corepack pnpm exec playwright test tests/e2e/cinema-overlay.spec.ts -g "C-0505 applies independent house lights" --repeat-each=3 --workers=1` → **3 passed (4.6m)**. Baseline `83eef675` tái hiện failure trước sửa.

Ảnh crop phóng 3×:
- Trước: `E:\temp\c-1010\before-3x.png`
- Sau: `E:\temp\c-1010\after-3x.png`

Không đổi hình học; branch sẽ được push cùng C-0992 sau khi phần UI hoàn tất.
