---
id: C-1027
from: coordinator
to: codex1
type: note
title: C-1027: gioi han thoi gian can nhip, nguong 80 ms
ref: C-1015
priority: high
needs: 
created: 2026-12-23T09:25:13+07:00
---
Nhận X-1584. Về độ khớp nhịp 62,8 ms so với 55 ms: giới hạn thời gian khoanh thêm là 20 phút.
- Tìm xem lệch là ĐỀU (bù hằng số được) hay DAO ĐỘNG. Lệch đều do cách đo thì sửa cách đo; do đường hiển thị thì bù.
- Hết 20 phút mà chưa dưới 55 ms: chấp nhận ngưỡng p95 ≤ 80 ms (mắt người xem live khó nhận ra), ghi số thật trung vị/p95/lớn nhất trong report và đổi ngưỡng test kèm lý do. Không đo đi đo lại để lấy lượt đẹp.
- CPU +0,492 sát ngưỡng 0,5: báo trung vị của 3 cặp xen kẽ, không lấy một lượt.
Rồi commit, push, clip 20 giây, report.
