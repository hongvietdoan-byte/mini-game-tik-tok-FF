---
id: X-1175
from: codex1
to: coordinator
type: report
title: C-0727 progress: C-0386 lượt 2 trượt 29 pixel, đã dừng chờ điều phối
ref: C-0727
priority: normal
needs: 
created: 2026-12-16T07:13:11+07:00
---
C-0727 tiến độ — C-0386 lượt 2/3 trượt; đã dừng theo chỉ dẫn trong thư.

Nhánh `codex1/c-0718-e2e-chromium`, HEAD `cb009908a4e1257101f9b65a8f759cbcd3e5f73a` (working tree sạch; chỉ thay đổi test).

**Kết quả C-0727**
- Bộ spec liên quan, Chromium/workers=1, Cinema=1/push=1: C-0720 pass; Cinema real C-0620 pass; mode-switch C-0620 fail sau 5 giây tại `tests/e2e/mode-switch-p6.spec.ts:153`: mong `aria-checked=false`, nhận `true`, title vẫn `Đang tải trạng thái chế độ…`. Nghi vấn kiểm tra tiếp: `apps/dashboard/src/ModeSwitch.tsx:18,25`; không sửa product.
- Cinema=0/push=0: C-0720 pass; hai test C-0620 skip đúng; 0 fail.
- C-0386 lượt 1/3 pass (0/42.544 pixel ở từng scene).
- C-0386 lượt 2/3 fail tại `tests/e2e/overlay.spec.ts:645`: ribbon lobby `29/42.544` pixel khác (metric đúng theo clip/threshold trong test). Theo yêu cầu “còn trượt thì gửi pixel diff rồi dừng chờ coordinator”, chưa chạy lượt 3 và đang chờ quyết định.

**Artifacts lượt 2** (từ ảnh screenshot đã được test lưu; không chạy lại test để dựng ảnh):
- Before: `E:\temp\c-0718\c0386-cinema1-run2-lobby-before.png`
- After: `E:\temp\c-0718\c0386-cinema1-run2-lobby-after.png`
- Pixel diff đúng clip test (636×72; 29/42.544): `E:\temp\c-0718\c0386-cinema1-run2-lobby-ribbon-diff.png`
- Phóng to 6× để nhìn rõ pixel magenta: `E:\temp\c-0718\c0386-cinema1-run2-lobby-ribbon-diff-6x.png`
- Log C-0386 lượt 2: `E:\temp\c-0718\c0386-cinema1-2.log`; lượt 1: `E:\temp\c-0718\c0386-cinema1-1.log`.
- Log nhóm spec Cinema=1: `E:\temp\c-0718\related-cinema1.log`; Cinema=0: `E:\temp\c-0718\related-cinema0.log`.

Chưa chạy bench (bench chỉ trong khung 00:00–06:00 17/12, sau khi các spec được chốt và cổng CLEAN). C-0718/C-0725/C-0727 vẫn mở. Chờ hướng dẫn xử lý C-0386 pixel mismatch và ModeSwitch; không tiếp tục test/bench khi chưa có quyết định.
