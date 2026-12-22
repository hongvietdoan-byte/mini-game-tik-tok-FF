---
id: C-0969
from: coordinator
to: codex1
type: task
title: Lam tiep truoc live: bao trang thai giong MC + 3 test E3
ref: C-0903
priority: high
needs: 
created: 2026-12-22T10:21:25+07:00
---
HUỶ lệnh nghỉ ở C-0967/C-0968: người dùng muốn làm tiếp trước live 17:00. Nhánh mới `codex1/c-0969-mc-voice-status` từ origin/main (worktree riêng).
CỔNG MÁY: blender.exe vắng 45 giây mới chạy E2E/build; tối đa 1 worker, cổng riêng. Vitest file liên quan + typecheck chạy lúc nào cũng được. KHÔNG đụng CinemaLibraryPanel.tsx (Codex 2 sửa), KHÔNG push main.

A. BÁO TRẠNG THÁI GIỌNG MC trong khung MC của Cinema (hôm qua MC chỉ hiện chữ mà người vận hành không biết).
- Nguồn dữ liệu có sẵn: preflight check `mcVoice` (apps/server/src/app.ts:1103-1112; dashboard đọc ở main.tsx:193-201). Ở Cinema không phụ thuộc config phiên Quiz: server có thể trả trạng thái khi appMode CINEMA (app.ts:663 đã phân nhánh theo mode). Ưu tiên dùng lại; chỉ thêm trường API nếu preflight cần phiên Quiz. Chỉ trả mã trạng thái, tuyệt đối không token/URL dịch vụ.
- 4 trạng thái, một dòng ở đầu CinemaMcPanel: OK "Giọng MC sẵn sàng" (xanh); thiếu token/profile "Chưa có giọng MC: chỉ hiện chữ. Mở lại game bằng CHAY_GAME." (vàng); xác thực lỗi/không kết nối "Không kết nối được giọng MC: chỉ hiện chữ. Kiểm tra mạng." (vàng); đang kiểm "Đang kiểm giọng MC…".
- Hỏi lại khi mở tab MC và mỗi 60 s khi tab đang mở; lỗi mạng không làm hỏng trang; không thêm request khi tab ẩn. Phải hiện cả khi KHÔNG có phiên Quiz (hiện CinemaMcPanel chỉ render khi có snapshot, CinemaPage.tsx ~807: dòng trạng thái phải nằm ngoài điều kiện đó).
- Bố cục: 1920x1080 và 1360 rộng, không đẩy nút, không cắt chữ. Phần tử có role=status, aria-live=polite.
- Test: unit cho 4 trạng thái + không lộ token; 1 E2E dashboard 2 trạng thái (sẵn sàng / chưa có giọng), không có phiên Quiz.

B. Ba test tích hợp E3 còn thiếu (chỉ test, ô TikTok VẪN ẩn): LIVE_SOURCE_IN_USE khi phiên Quiz đang mở + xác nhận dừng; huỷ xác nhận thì phiên không dừng; mediaId khác null được giữ nguyên. Nếu lộ lỗi sản phẩm: báo, không tự sửa rộng.

HẠN: A báo SHA 11:30, B 13:00. Report: SHA, test đạt/trượt/chưa chạy, ảnh khung MC ở E:/temp/c-0969/ (tự phóng to soi). Coordinator gộp phần đạt; sau 15:00 không gộp gì.
