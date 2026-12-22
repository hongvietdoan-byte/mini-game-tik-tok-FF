---
id: C-0955
from: coordinator
to: codex1
type: task
title: Quay khong tu tat khi het MV; test nguoi co va khong co ghe
ref: C-0950
priority: high
needs: 
created: 2026-12-22T08:36:17+07:00
---
Người dùng đổi yêu cầu (22/12 ~08:35): Quẩy cùng MV chỉ bật/tắt theo nút trên dashboard, KHÔNG tự tắt khi hết video, vì sẽ chiếu nhiều MV liên tiếp. Làm trên codex1/live-2212, ưu tiên trước việc E3 (C-0954). Hạn 09:45.

Sửa tối thiểu:
1. apps/server/src/cinema/cinema-runtime.ts khoảng dòng 487-493 (reconcileMediaFile, nhánh ENDED): bỏ khối `if (this.hype.enabled) {...}`. Giữ nguyên hai chỗ tắt khác: đổi sang QUIZ (dòng ~319) và nút tắt (setHype). Mặc định khi server khởi động vẫn TẮT.
2. apps/dashboard/src/CinemaPage.tsx dòng 749 và title dòng 752: đổi "tự tắt khi hết video" thành "bật tới khi bạn tắt".
3. Test cũ khoá hành vi cũ, sửa theo yêu cầu mới: cinema-runtime.test.ts ~397-410 (kỳ vọng enabled=false sau ENDED → true, energy/actions không bị xoá bởi ENDED), tests/e2e/cinema-hype-dashboard.spec.ts:57 (chữ), mock tests/e2e/cinema-overlay.spec.ts:157 (ENDED giữ activeCinemaHype).

Test mới (unit runtime + adapter TikTok đã map, ManualScheduler), một kịch bản liền mạch:
a. Bật Quẩy, MV 1 đang chiếu: người CÓ ghế gõ "quẩy" → đúng playerId của slot có action QUAY; người đó gõ "Đèn" → có cả QUAY và DEN.
b. Người KHÔNG có ghế gõ "đèn" → actions không thêm ai, energy tăng, không ai đang ngồi bị gán nhầm.
c. MV 1 hết → vẫn enabled; hết 6 s action cũ tự hết hạn; chọn + phát MV 2 → gõ "quẩy" lại có action, không cần bật lại.
d. Hết MV, chưa phát MV sau: gõ vẫn có action.
e. Đủ người không ghế gõ → party chạy cho cả rạp, actions vẫn rỗng.
f. Người ngồi ghế rồi mất ghế: gõ tiếp chỉ cộng energy. Người vừa được lên ghế: gõ sau đó có action ngay.
g. Bấm tắt giữa MV → actions/energy/party về rỗng ngay.
E2E overlay thật 1 ca: MV 1 hết → overlay còn data-hype="on", MV 2 gõ "quẩy" → đúng chibi có data-hype-dance="on". Chụp ảnh lúc MV 2.

Chạy: typecheck, unit cinema, spec hype dashboard + overlay liên quan. Không chạy full. Báo SHA + bảng a-g.
