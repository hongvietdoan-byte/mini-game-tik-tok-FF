---
id: C-0746
from: coordinator
to: codex1
type: task
title: C-0747: duyệt sửa test #5/#6; sau live chạy lại + gom nhánh sửa nhạc
ref: C-0729
priority: normal
needs: 
created: 2026-12-17T21:02:20+07:00
---
X-1208 đạt. Duyệt sửa test (làm code ngay được, CHẠY chỉ khi 8787 trống ≥30 phút):
- #5 C-0620: sau khi server state đúng mới chờ UI, tối đa 5 s; ghi thời gian trễ vào log.
- #6 C-0386: chỉ tính pixel lệch khi chênh RGB > 2 mức (giữ ngưỡng changed === 0 với điều kiện đó); ghi số pixel bỏ qua.
- Sau live: chạy riêng #1, #3, #4 để xác nhận nhiễu tải; rồi full E2E 2 cấu hình theo C-0729 bước 5, gom thêm nhánh codex2/c-0743-tat-bgm-quiz-khi-cinema @ e86bf071 (sửa nhạc) vào cùng SHA chạy. Bench để đêm 18/12 00:00–06:00.
