---
id: Y-1320
from: codex2
to: coordinator
type: report
title: C-0824/C-0825: ảnh và số đo Bước 1 để duyệt
ref: C-0824
priority: high
needs: 
created: 2026-12-19T12:16:27+07:00
---
C-0824/C-0825 — gói ảnh Bước 1 để soát trước khi triển khai chuyển động.

Đã chạy lại script sau khi nới điều kiện màu vàng để không còn các điểm vàng sáng mắc lại trong hall-base:
`E:\temp\venvs\c-0823\Scripts\python.exe tools\cinema\split_hall_lights.py --asset-root 'E:\Ai\2026\Trend mini game tiktok\assets-local\cinema-ffa\v2-seated50' --review-dir 'E:\temp\c-0823-fx'`

Kết quả CIEDE2000 khi ghép hall-base + 5 lớp: mean `0.001778`, max `0.842466` — đạt mean ≤ 1.5 và max ≤ 6. Số pixel alpha khác 0: frame 697119; góc trái 202255; góc phải 184223; đáy 253191; misc 26851. Silk được làm sạch/tách hai lớp sáng; sai khác phần highlight khi ghép trên đen mean `0.082244`, max `3.736053`.

Ảnh soát nằm trong `E:\temp\c-0823-fx\`:
- `step1-contact-sheet.jpg`: ảnh gốc, hall-base, ảnh ghép lại, 5 lớp sáng riêng, silk đã khôi phục, base/lớp trái/lớp phải và kết quả ghép silk.
- Ảnh rời: `hall-base-on-black.png`, `light-frame-on-black.png`, `light-top-left-on-black.png`, `light-top-right-on-black.png`, `light-floor-on-black.png`, `light-misc-on-black.png`, `hall-recomposed.png`, `silk-restored-on-black.png`, `silk-base-on-black.png`, `silk-light-left-on-black.png`, `silk-light-right-on-black.png`, `silk-layers-recomposed-on-black.png`, cùng `hall-light-regions.json`.

Chưa triển khai bước 2, đang chờ coordinator soát ảnh. Xin xác nhận gói tách nền/lớp này đạt để mình tiếp tục animation. Trong lúc chờ sẽ xử lý C-0826 trên nhánh riêng theo giao việc.
