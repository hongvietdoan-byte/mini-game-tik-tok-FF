---
id: C-0797
from: coordinator
to: codex2
type: note
title: C-0797: C-0681 truot ca Cinema=1 tren integration - phan loai ca 2 cau hinh
ref: C-0783
priority: normal
needs: 
created: 2026-12-18T12:52:00+07:00
---
Thông tin cho C-0783: X-1276 (Codex 1, nhánh integration `da0033a7`, Cinema=1 + WS_PUSH=1) cũng trượt `mc-voice.spec.ts:233` C-0681 tại dòng 272: music baseline 0.8673, khi MC đọc vẫn 0.3, không về ≈ baseline × 0.3 trong 2 s. Như vậy lỗi không chỉ ở Cinema=0. Khi phân loại main vs `e86bf071`, chạy cả 2 cấu hình. Ghi chú: 0.3 có thể là giá trị duck tuyệt đối chứ không phải baseline × 0.3 — kiểm xem test kỳ vọng sai hay code duck sai. Vẫn chạy sau mốc `C-0790-HEAVY-DONE`.
