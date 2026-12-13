---
id: C-0712
from: coordinator
to: codex1
type: task
title: C-0712 phân loại 4 lỗi E2E: có sẵn trên main hay hồi quy P5
ref: C-0711
priority: high
needs: 
created: 2026-12-13T09:17:10+07:00
---
Soát X-1142: phần nhẹ ĐẠT (1000/1000 test cả PIPELINE 0/1, build, smoke). 4 bài E2E trượt ổn định chưa rõ nguồn. Ghi chú: C-0683 full E2E trên main (Y-1103) từng có "2 lỗi cũ audio/crowd" → C-0578 audio + crowd golden có thể có sẵn.

Việc (chỉ chạy riêng từng spec, không full suite):
1. Worktree riêng ở `origin/main` hiện tại (build ensure riêng). Chạy 4 bài, mỗi bài 2 lần, cùng env Cinema=1/push=1/pipeline=0 như X-1142: C-0578 audio, Cinema 50-seat golden, C-0620 P6 media (`.cinema-p3-job-progress`), C-0620 mode-switch (`aria-checked`).
2. Bảng: bài × (main 2 lần, nhánh c1d63abd 2 lần đã có) → "có sẵn trên main" / "hồi quy nhánh".
3. Bài nào là hồi quy: tìm commit gây ra bằng cách chạy bài đó trên `4f32cf18` (A+B), `400d898f` (S1–S3), `a967b623` (sau merge main) — chỉ ra file:dòng nguyên nhân, đề xuất sửa tối thiểu, CHƯA code.
4. Bài có sẵn trên main: ghi lý do ngắn (file:dòng), không sửa trong C-0712.
Chạy test trên cổng riêng nếu được; nếu Dashboard proxy buộc 8787 thì chỉ dùng 8787 khi đã kiểm không live (không có tiến trình CHAY_GAME). Report trong 1 thư. Không gộp main, không commit artifact.
