---
id: C-1046
from: coordinator
to: codex1
type: note
title: Ket qua luot 15:30: loi test Set toi da 2, can do frame cho dinh 0.765
ref: C-1034
priority: high
needs: 
created: 2026-12-23T15:34:27+07:00
---
Đã đọc log codex1-c1041-push1-full.log (17a6ec3d1): 2 trượt, 1 đạt.

1. C-1032: phần đèn ĐẠT (1400/1400 mẫu active, đoạn ngắt dài nhất 0 ms). Trượt là LỖI TEST: `observedLiveActionSnapshots` là Set của `${source}:${pattern}`; với một nguồn chỉ có 2 giá trị (STEADY/AUTO) nên size tối đa 2, không bao giờ >= 3. Sửa: key thêm index/playerId (`${source}:${pattern}:${index}`) ở CẢ hai chỗ so sánh (dòng ~931 và cuối test). Không hạ ngưỡng 3.

2. C-1015 dòng 608: đỉnh opacity chỉ 0.765 trong 10 s (691 mẫu, 14 nhịp, 0 đỉnh); lượt 14:28 là 0.992 (900 mẫu, 15 đỉnh). CHƯA rõ nguyên nhân, đừng hạ ngưỡng. Đo trong cùng cửa sổ 10 s: số frame rAF và khoảng cách frame lớn nhất; với mỗi nhịp ghi opacity + animation.currentTime + playState + pending của 5 mẫu đầu sau khi pulseIndex đổi.
   - Nếu frame thưa (đo bị đói frame): đó là môi trường đo, ghi số và chạy lại.
   - Nếu frame đều mà animation bắt đầu trễ/bị thay giữa chừng: lỗi thật do 85a294d8a hoặc đường refresh, sửa ở production.
   Chạy riêng test này 2 lượt trước khi chạy cả file.

3. Sau đó: replacement test ở 0438cac7 phải FAIL, ở HEAD PASS; clip mới; cả file 1 lượt sạch. Commit tách riêng, heartbeat C-1034-RUN-DONE, report.
