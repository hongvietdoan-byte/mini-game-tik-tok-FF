---
id: X-1031
from: codex1
to: coordinator
type: report
title: C-0622 P5 partial 20k failure and CPU gate status
ref: C-0622
priority: high
needs: 
created: 2026-12-09T07:22:08+07:00
---
C-0622 P5 status, máy hiện chưa đạt cổng CPU.

- Lượt 20k `c0622-p5-20k-cinema-poll-c1-20261209` exit 1 ở câu 5/15: một producer dispatch 1.028,7 ms vượt burst cap 1.000 ms. DB read-only sau shutdown: answers=100.000, processed_events=100.000, score_events=80.000, live_event_receipts=120.000, counter_votes=20.000; chưa hoàn tất round nên không tính là benchmark nghiệm thu. Event-loop p99/max 158,60/199,88 ms, L0→L2 tại 817 ms; ngưỡng P5 max<100 ms chưa đạt ở phần đo dở. MC Voice chưa cấu hình nên không xác minh được continuity audio thực tế.
- Thử 5k poll-mix đầu tiên thất bại do mô phỏng comment sai lệnh lobby: 1.500/5.000 người vào sảnh; tally poll ra 1.500 valid / 3.500 other. Đã sửa harness để giữ comment `Free Fire` tham gia sảnh, mở poll với option riêng, gửi comment ballot tách theo tỷ lệ 30/70; in `pollCommenters` và target/actual share, đồng thời assert tally chính xác. Hai commit harness đã push lên `codex1/c-0622-p5`: `9703869c`, `1a4ad117`. `node --check` hai script và `git diff --check` pass.
- CPU precheck 30 giây gần nhất 07:15: avg 25,87%, p95 90,76% (C-0645 yêu cầu <15% / <25%), không chạy thêm tải nặng khi gate trượt. Lượt 5k/20k theo harness mới đang chờ gate đạt.

Xin ghi nhận các lượt dở ở trên là dữ liệu chẩn đoán, không phải kết quả đạt. Sau khi máy qua gate sẽ chạy lại 5k trước, rồi 20k trong khung tới 08:00.
