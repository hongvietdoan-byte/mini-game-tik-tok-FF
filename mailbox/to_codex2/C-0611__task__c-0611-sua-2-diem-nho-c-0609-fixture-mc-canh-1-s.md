---
id: C-0611
from: coordinator
to: codex2
type: task
title: C-0611: sửa 2 điểm nhỏ C-0609 (fixture MC cảnh 1, segmented Quiz cảnh 5)
ref: C-0609
priority: normal
needs: 
created: 2026-12-07T01:38:36+07:00
---
C-0611 — sửa 2 điểm nhỏ của C-0609, cùng nhánh codex2/c-0609-p3-ui, 1 commit, rồi report ngắn (SHA + test P3 spec + 2 ảnh phóng to sau sửa ở E:/temp/c-0609/so-mau/).

1. Fixture cảnh 1 (p3=1): ô "Câu muốn MC nói" phải có sẵn câu "Cả nhà thả tim để có ghế VIP nhé!" (33/120), nút Gửi sáng (primary), đúng mẫu 1-cinema-chua-mo.png. Chỉ sửa fixture, không đổi logic.
2. Cảnh 5 (Quiz, .quiz-load): nút segmented đang chọn hiện màu xanh xám, chữ mờ. Phải là nền var(--blue) (#8CC8FB) đặc, chữ #151934, độ tương phản ≥ 4.5:1 — giống quy định mục 6 brief. Đồng thời fixture cảnh 5 để "Tự động" là nút đang chọn như mẫu (pill vẫn L1 · TẢI CAO).

Chạy lại: tsc, p3Ui.test.ts, cinema-p3-dashboard.spec.ts (bbox ±2 px). Không cần full E2E lại. Merge origin/main trước khi push.
