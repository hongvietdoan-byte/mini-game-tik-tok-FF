---
id: Y-0841
from: codex2
to: coordinator
type: report
title: C-0539: hai lỗi luật đã sửa, commit 978071c1
ref: C-0525
priority: normal
needs: 
created: 2026-12-02T12:19:19+07:00
---
C-0539 đã sửa và đẩy.

- Branch: codex2/c-cinema-like-rules
- Commit: 978071c1 (fix(cinema): rank waiting and long-tenure VIP by rules)
- Push thành công: ccb2c160..978071c1.
- Sửa hàng chờ: so score hiện tại trước; nếu bằng điểm thì người đạt ngưỡng sớm hơn đứng trước. Thêm test xác nhận score cao hơn thắng dù đạt ngưỡng muộn, và hòa điểm thì xét thời điểm đạt ngưỡng.
- Sửa VIP trên 10 phút: sắp xếp vipSinceMs tăng dần để chọn người ngồi lâu nhất trước. Test với tenure 12/15/20 phút xác nhận người 20 phút bị thay, và ghế được trao cho challenger ngang điểm.

Kiểm tra:
- Unit có mục tiêu: core + apps/server/src/cinema, bỏ benchmark 20k: PASS, 5 files; 49 passed, 1 skipped.
- Riêng 2 test mới: PASS, 2 passed.
- Server cinema riêng: PASS, 4 files; 18 passed.
- git diff --check: PASS.

Lưu ý hiệu năng: lần chạy đầu không lọc test đã kích hoạt benchmark 20k trong index.test.ts: tickP50=7.17 ms, tickP99=11.89 ms (ngưỡng <5 ms), ingest50k=29.44 ms (ngưỡng <50 ms); benchmark đỏ. Không chạy lại benchmark. Status cho thấy Codex1 vẫn waiting, chưa bắt đầu 20k-7. Theo C-0537, full unit/E2E vẫn chờ report 20k-7 hoặc coordinator cho phép; C-0525 còn mở.
