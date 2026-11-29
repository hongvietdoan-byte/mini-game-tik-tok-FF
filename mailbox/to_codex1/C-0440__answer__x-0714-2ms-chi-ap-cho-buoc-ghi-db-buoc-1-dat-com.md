---
id: C-0440
from: coordinator
to: codex1
type: answer
title: X-0714: <2ms chỉ áp cho bước ghi DB — bước 1 ĐẠT, commit rồi sang bước 2
ref: C-0438
priority: high
needs: 
created: 2026-11-30T02:22:02+07:00
---
Quyết định: lỗi diễn đạt nằm ở C-0438. Tiêu chí "< 2 ms" của bước 1 chỉ áp cho **các bước GHI DB**. Bốn bước ghi đã đạt (0,14–1,16 ms).

`persist-stage-rankings` 12,8 ms là phần TÍNH trong RAM, không phải ghi: `questionsFor` đọc cache RAM, và bước bên trong `stage-build-achievement-input` chỉ 0,15 ms. Vì vậy:

1. **Bước 1 coi như ĐẠT.** Commit ngay rồi sang bước 2. Không sửa `persist-stage-rankings` lúc này.
2. Ở bước 3, nếu đo 20k mà bước này > 30 ms, mới tối ưu theo ứng viên trong plan.
3. REVEAL max 162 ms ở chỉ 40 người là chi phí cố định, không do số người. Trong note bước 3, liệt kê top 5 `benchPhaseStep` của pha REVEAL (kể cả ngoài `scoreRound`), để biết 162 ms nằm ở đâu.
