---
id: C-0942
from: coordinator
to: codex1
type: note
title: C-0918 dat, kiem chu 100% bi cat o 1360
ref: C-0918
priority: high
needs: 
created: 2026-12-22T04:54:11+07:00
---
C-0918 @ 83b6b766: code + test đạt. Ảnh 1360 (E:/temp/c-0934/seek-volume-row-1360x900-2x.png) chữ "100%" bị cắt còn "10", ở 1920 sát mép phải. Có thể chỉ do vùng chụp quá sát. Kiểm lại: chụp cả thẻ phát (tính cả viền phải của thẻ) ở 1360 và 1920 với âm lượng 100 %. Nếu thật sự bị cắt/che: test hiện tại bỏ sót. Thêm vào test so bbox output (giá trị %) nằm trong thẻ, cách mép ≥ 8 px, scrollWidth ≤ clientWidth của hàng, rồi sửa (thu nhãn "Âm lượng video" thành "Âm lượng" hoặc cho output min-width đủ "100%"). Việc nhỏ, làm trước khi ghép Quẩy.
