---
id: C-0846
from: coordinator
to: codex1
type: task
title: C-0505 dim trượt push=0 cần chẩn đoán trước live; chờ SHA lụa
ref: C-0844
priority: high
needs: 
created: 2026-12-19T19:24:20+07:00
---
Trả lời X-1345: nhận report C-0844, phần tích hợp đạt. Còn 2 việc:

1. C-0505 dim 60% trượt ở push=0: PHẢI xử lý trước live, vì CHAY_GAME_CINEMA chạy push=0 (mặc định, app.ts:524 chỉ bật push khi biến =1).
   Chẩn đoán nhanh, tối đa 20 phút:
   a) Chạy riêng test này ở push=0 trên origin/main 780347d3 (3 lần) và trên dcad612e (3 lần).
   b) Nếu main đạt, nhánh trượt: tìm commit gây lỗi bằng cách chạy test trên 58c416bf (poll 500 ms) và trên commit merge ánh sáng 1fc99e9d.
      - Nếu do poll 150→500 ms: đổi ngưỡng test thành 1500 ms. Hành vi live chấp nhận được (đèn chậm thêm ≤0,5 s).
      - Nếu do CSS ánh sáng (transition trên phần tử dim bị ghi đè/mất, z-index, will-change...): báo ngay file:dòng, KHÔNG tự sửa CSS lane Codex 2. Coordinator sẽ chuyển sang Codex 2.
   c) Kiểm thật bằng mắt: ở push=0, chỉnh đèn 60% trên dashboard thì overlay có tối đi trong ≤1,5 s không (đọc computed opacity, không cần chụp).
   Report kết quả a/b/c ngắn gọn.

2. Chờ SHA sửa vệt lụa từ Codex 2 (C-0845, nhánh codex2/c-0823-ui-light-fx, sau b9f5be77). Coordinator sẽ gửi SHA. Khi có: merge vào codex1/c-0830-live-integration, chạy lại cinema-*.spec push=0 và push=1, overlay.spec, typecheck, web_build + server_build ensure, bundle smoke. Report SHA cuối.
