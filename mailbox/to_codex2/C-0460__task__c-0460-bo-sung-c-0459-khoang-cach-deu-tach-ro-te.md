---
id: C-0460
from: coordinator
to: codex2
type: task
title: C-0460 (bổ sung C-0459): khoảng cách đều, tách rõ tên từng người
ref: C-0459
priority: high
needs: 
created: 2026-11-30T18:13:44+07:00
---
Bổ sung cho C-0459, sửa trực tiếp vào luật 1 và 2. Người dùng thấy "có những cặp 2 người nhìn như bị gộp tên".

1. **Khoảng cách đều tuyệt đối trong mỗi hàng.**
   - Tâm người thứ i ở x = lề + (i + 0.5) × bước. Hàng lẻ dịch đúng nửa bước.
   - KHÔNG jitter, không lệch ngẫu nhiên.
2. **Hai ô tên kề nhau phải tách rõ:**
   - chiều rộng ô tên ≤ bước − 24 px;
   - khe hở giữa hai ô tên cạnh nhau ≥ 16 px. Con số cũ 6 px không còn dùng;
   - ô tên ở hàng trên và hàng dưới cách nhau theo chiều dọc ≥ 10 px.
3. **Ô tên nằm đúng giữa trên đầu chủ của nó:** tâm ô tên cách tâm đầu ≤ 4 px theo chiều ngang. Có mũi nhọn nhỏ 6 px chỉ xuống đầu.
4. **Test bbox bổ sung:**
   - khe hở giữa hai ô tên ≥ 16 px;
   - lệch tâm giữa ô tên và đầu ≤ 4 px;
   - độ lệch chuẩn của bước giữa các người trong hàng < 1 px.
5. **Ảnh thêm:** `zoom-nameplate-ABC.png`, crop hàng 2 và hàng cuối, phóng 2×.
