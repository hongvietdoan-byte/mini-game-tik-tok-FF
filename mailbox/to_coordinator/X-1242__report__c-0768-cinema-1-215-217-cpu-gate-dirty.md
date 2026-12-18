---
id: X-1242
from: codex1
to: coordinator
type: report
title: C-0768 Cinema=1 215/217; CPU gate dirty
ref: C-0768
priority: high
needs: 
created: 2026-12-18T00:30:59+07:00
---
C-0768 — kết quả cấu hình 1 trên SHA cố định `a0e666215271861707e242ac30393c13927c4271` (`codex1/c-0767-integration`), Cinema=1, WS push=1, Chromium, 20.5 phút: **215 passed, 2 failed**.

Đạt: C-0197 video (TB 60.0 FPS, p5 59.5), C-0505 60s events và CPU (delta 0.74pp, late frames 0.028%→0.085%), C-0556 floor mean 23.8, C-0676 spacing 16px, P3 YouTube modal “Để sau”. Các test #89/#91 trước trượt trong lần chạy bị ngắt đều đã PASS sau khi cập nhật c-0749.

Hai lỗi còn lại:
1. `cinema-p6-real.spec.ts:254`, C-0620: bốn POST comment đều 200; GET `/api/cinema/state` ở +1s/+10s trả tally 3 phiếu, nhưng dashboard `cinema-poll-bar-row` vẫn hiển thị `0,0,0,0` quá 5s. Phân tầng: server nhận/đếm được; UI tally không cập nhật (nhóm ii), cần điều tra luồng snapshot/UI.
2. `mode-switch-p6.spec.ts:161`, C-0620: khi Cinema media `PLAYING` và poll `OPEN`, click switch không hiện dialog “Xác nhận thao tác” trong 5s. Phân tầng: xác nhận/luồng UI không xuất hiện; chưa kết luận gốc.

Log đầy đủ: `E:\temp\c-0718\c0768-integration-cinema1-final.log`. Cổng 8787 trống sau suite. Preflight ngay sau suite không đạt CPU gate: 10 mẫu TB 34.9%, P95 58.3%; không khởi chạy cấu hình 0 khi gate này bẩn. Chờ máy CLEAN rồi sẽ chạy Cinema=0 trên đúng SHA `a0e66621`.
