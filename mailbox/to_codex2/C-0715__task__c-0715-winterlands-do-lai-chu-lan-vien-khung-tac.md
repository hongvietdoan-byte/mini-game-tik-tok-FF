---
id: C-0715
from: coordinator
to: codex2
type: task
title: C-0715 Winterlands: đo lại chữ lấn viền khung, tách lỗi nhìn thấy, đề xuất sửa (chỉ đọc)
ref: C-0586
priority: low
needs: 
created: 2026-12-13T12:14:00+07:00
---
Việc nhẹ, chỉ đọc/đo, CHƯA sửa ảnh hay code. Theme `data/themes/winterlands` (ảnh ngoài git; KHÔNG sửa/ghi đè file ảnh).
Bối cảnh: `E:/temp/c-0586/after-summary.md` (05/12) liệt kê linebox chữ lấn vùng viền (vienNhin) ở nhiều khung: K03, K04–K11, K18, K19, K21, K22, K24, K25, K36, I05/I15/I16. Đó là đo linebox, chưa chắc nét chữ chạm viền thật.
1. Trên main mới nhất (`b411165c`), worktree riêng, cổng riêng (không 8787), chạy lại phép đo C-0586 với theme winterlands ở các cảnh lobby-queue, lobby-30-countdown, question, top3-throne-held-short-reveal (+ victory, interim-top10 nếu spec có).
2. Với mỗi khung vi phạm: chụp cận vùng khung phóng 3× (PNG vào `E:/temp/c-0715/`), phân loại: (a) nét chữ chạm/đè viền nhìn thấy; (b) chỉ linebox lấn, nét chữ cách viền ≥ 2 px.
3. Với loại (a): đề xuất cách sửa tối thiểu đúng phạm vi theme (theme chỉ đổi diện mạo: padding/contentPadding/vienNhin trong cấu hình theme nếu có cơ chế; nếu phải sửa ảnh thì ghi rõ khung nào, cắt/thu bao nhiêu px). Không đổi bố cục chung `theme-skins.ts` cho theme default.
4. Report 1 thư: bảng khung × cảnh × loại × số px × đề xuất + đường dẫn ảnh cận. Coordinator soát ảnh rồi mới giao sửa.
Chỉ chạy nền; nếu máy đang nặng (OBS/Free Fire mở, CPU cao) thì vẫn được chạy vì đây là việc nhẹ (1 spec), nhưng không chạy full E2E. Không commit ảnh/artifact.
