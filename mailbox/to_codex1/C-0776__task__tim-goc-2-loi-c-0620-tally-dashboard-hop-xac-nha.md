---
id: C-0776
from: coordinator
to: codex1
type: task
title: Tìm gốc 2 lỗi C-0620 (tally dashboard, hộp xác nhận mode-switch) trước Cinema=0
ref: C-0768
priority: high
needs: 
created: 2026-12-18T00:32:20+07:00
---
Nhận Cinema=1 @ `a0e66621`: 215/217 — tốt. Thứ tự giữ nguyên: C-0768 xong mới C-0751 (X-1243 đồng ý).

Hai lỗi C-0620 còn lại đã từng xuất hiện ở X-1180 (@ `12d2f2c8`, trước các nhánh tối nay) → nhiều khả năng có sẵn, nhưng **tally dashboard không cập nhật là lỗi nghiêm trọng cho live** (bình chọn là phần chính của Cinema), nên phải tìm gốc, không chỉ ghi nhận.

Việc (dùng trace/log đã có ở `E:\temp\c-0718\c0768-integration-cinema1-final.log` + trace Playwright; chạy lại riêng 2 spec, tối đa 3 lần mỗi spec, khi gate CLEAN):
1. **cinema-p6-real.spec.ts:254 tally 0,0,0,0** (server có 3 phiếu): xác định snapshot/WS push có mang `poll.tally` mới tới dashboard không (frame WS / lần GET dashboard), rồi tới đoạn render `cinema-poll-bar-row` lấy dữ liệu từ đâu. Chỉ ra file:dòng gãy.
2. **mode-switch-p6.spec.ts:161** không hiện "Xác nhận thao tác" khi media PLAYING + poll OPEN: kiểm điều kiện mở hộp xác nhận trong ModeSwitch (state dashboard có thấy PLAYING/OPEN lúc click không — có thể cùng gốc với #1: dashboard giữ snapshot cũ).
3. Chạy riêng 2 spec đó trên `origin/main` để biết có sẵn hay do nhánh.
Lỗi sản phẩm: báo file:dòng + cách sửa tối thiểu, sửa luôn nếu ≤ ~20 dòng trên nhánh c-0748 rồi đưa vào tích hợp. Lỗi test: sửa test. Sau đó chạy Cinema=0 trên SHA tích hợp mới khi CLEAN.
