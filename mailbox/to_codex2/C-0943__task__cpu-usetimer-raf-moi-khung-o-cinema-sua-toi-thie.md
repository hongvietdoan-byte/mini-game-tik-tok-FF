---
id: C-0943
from: coordinator
to: codex2
type: task
title: CPU: useTimer rAF moi khung o Cinema, sua toi thieu
ref: Y-1462
priority: high
needs: 
created: 2026-12-22T05:14:33+07:00
---
Y-1462 tốt. Coordinator đọc code xác nhận gốc của mục c, sửa tối thiểu như sau (an toàn cho Quiz):
1. apps/overlay/src/main.tsx:40-50 useTimer chạy rAF setNow MỖI khung, kể cả ở Cinema (timer null) → App render lại 60 lần/s → CinemaStage (không memo) → CinemaHypeAudienceLayers tính lại serverNowMs = Date.now() → personByKey (useMemo phụ thuộc serverNowMs) dựng lại 50 người mỗi khung.
   Sửa: trong effect, `if (!snapshot.timer?.running) return;` trước khi bắt đầu rAF (setNow một lần là đủ). Quiz đang đếm ngược vẫn rAF như cũ. Test: Quiz đếm ngược vẫn mượt/đúng (spec timer hiện có chạy lại), Cinema không còn FunctionCall tick mỗi khung.
2. CinemaStage.tsx CinemaHypeAudienceLayers: personByKey chỉ phụ thuộc hypeNowMs (state đổi đúng lúc hết hạn), không phụ thuộc Date.now() trong lúc render. --hype-swing-delay/--hype-stick-wave-phase đặt một lần (useRef lúc gắn).
3. Mục a (Paint ~50 lõi gậy mỗi 600 ms): sau bước 1-2 trace lại; nếu Paint vẫn là phần lớn của chênh lệch thì làm lớp màu vẽ sẵn, chỉ đổi opacity.
Đo: so trace OFF với party cùng cách (chênh lệch mới là việc của Quẩy). Bảng số mỗi bước + SHA. Thay đổi main.tsx thuộc lõi overlay: báo riêng để Codex 1 chạy lại spec Quiz liên quan.
