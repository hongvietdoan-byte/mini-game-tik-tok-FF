---
id: C-0971
from: coordinator
to: codex1
type: task
title: Soat 0c5543d0: hoi lai khi CHECKING, tach loi dang nhap
ref: C-0969
priority: high
needs: 
created: 2026-12-22T11:03:49+07:00
---
Đã soát 0c5543d0: phần server đạt. Sửa 2 điểm trên cùng nhánh, rồi chạy test và báo SHA:
1. CinemaPage.tsx useEffect trạng thái giọng: lần hỏi đầu server luôn trả CHECKING (probe chạy nền), dashboard phải chờ 60 s mới hỏi lại → "Đang kiểm giọng MC…" treo cả phút. Khi nhận CHECKING thì hỏi lại sau 2 s (một setTimeout, tối đa 10 lần, dọn khi unmount/đổi tab), các trạng thái khác giữ nhịp 60 s. Test: CHECKING rồi READY phải hiện READY trong ≤ 4 s.
2. mcVoiceStatus.ts: AUTH_ERROR tách riêng "Dịch vụ giọng từ chối đăng nhập: MC chỉ hiện chữ. Cần đổi mã rồi mở lại game." (chữ "Kiểm tra mạng" chỉ dành cho UNREACHABLE).
Ảnh cần thêm trạng thái "Giọng MC sẵn sàng" và ảnh nguyên tab MC khi CÓ phiên Quiz (hiện chỉ có trạng thái chưa có giọng, không phiên). Báo kết quả từng test, gồm 3 test E3.
